import test from 'node:test';
import assert from 'node:assert/strict';
import { ranked, challenge } from '../server/ranked.mjs';
import { previewDatabase } from '../server/local-ranked.mjs';
import { createProofGraphServer } from '../server.mjs';
function context(t) {
  const db=previewDatabase();
  t.after(()=>db.close());
  let time=Date.parse('2026-12-14T09:00:00Z');
  async function send(visitor='alice',payload,expected=200,origin='https://example.test'){
    const req=new Request('https://example.test/api/ranked',payload?{
      method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(payload)
    }:{});
    const res=await ranked(req,db,visitor,{clock:()=>time});
    assert.equal(res.status,expected);
    assert.match(res.headers.get('cache-control'),/no-store/);
    return res.json();
  }
  const start=visitor=>send(visitor,{action:'start'});
  const key=visitor=>JSON.parse(db.prepare('SELECT challenge FROM ranked_attempts WHERE visitor=?').bind(visitor).first().challenge).answer;
  const answer=(r,choice=0)=>({action:'answer',token:r.token,choice});
  return {db,send,start,key,answer,advance:ms=>time+=ms};
}
test('only signed-in visitors can start, and answers stay on the server',async t=>{
  const {send,start}=context(t);
  await send('',{action:'start'},401);
  await send('alice',{action:'start'},400,'https://external.test');
  assert.equal((await send()).state,'ready');
  const r=await start();
  assert.equal(r.state,'active');
  assert.deepEqual(Object.keys(r.question).sort(),['choices','code','prompt','skill']);
  assert.equal('correct' in r,false);
  assert.ok(!JSON.stringify(r).includes('alice'));
});
test('fresh start, multiple tabs and refresh return the same timer and challenge',async t=>{
  const {send,start,advance}=context(t);
  const [first,second]=await Promise.all([start(),start()]);
  assert.deepEqual(first,second);
  advance(75000);
  for(const r of [await send(),await start()]){
    assert.equal(r.deadline,first.deadline);
    assert.equal(r.token,first.token);
    assert.deepEqual(r.question,first.question);
  }
});
test('rejects client scores, timestamps, extra fields, invalid choices and foreign attempts',async t=>{
  const {start,answer,send}=context(t);
  const r=await start();
  const good=answer(r);
  for(const patch of [{score:6},{deadline:0},{visitor:'alice'},{choice:4},{choice:-1},{choice:'1'},{choice:1.5},{token:'a'.repeat(600)}]){
    await send('alice',{...good,...patch},400);
  }
  const other=await start('bob');
  const foreign=await send('bob',good);
  assert.equal(foreign.token,other.token);
  assert.ok(foreign.message);
  assert.equal((await send()).step,0);
});
test('concurrent and repeated submissions advance once and the key rotates',async t=>{
  const {start,answer,send,key}=context(t);
  const first=await start();
  const msg=answer(first,key('alice'));
  const results=await Promise.all([send('alice',msg),send('alice',msg)]);
  assert.equal(results.filter(r=>r.message).length,1);
  const r=await send('alice',msg);
  assert.equal(r.step,1);
  assert.notEqual(r.token,first.token);
  assert.equal('correct' in r,false);
});
test('server grades answers, retains finished attempts, and handles ties privately',async t=>{
  const {start,answer,send,key}=context(t);
  for(const [visitor,points] of [['alice',3],['bob',6],['chris',6]]){
    let r=await start(visitor);
    for(let i=0;i<6;i++){
      assert.equal(r.step,i);
      r=await send(visitor,answer(r,(key(visitor)+Number(i>=points))%4));
    }
    assert.equal(r.state,'finished');
    assert.equal(r.correct,points);
    assert.equal(r.placement,1);
    assert.equal(r.token,undefined);
    assert.deepEqual(await start(visitor),r);
  }
  const r=await send();
  assert.equal(r.placement,3);
  assert.equal(r.participants,3);
  assert.equal(JSON.stringify(r).includes('bob'),false);
});
test('exact deadline blocks answers and midnight IST allows a new attempt',async t=>{
  const {start,answer,send,advance,key}=context(t);
  const first=await start();
  advance(first.duration);
  const final=await send('alice',answer(first,key('alice')));
  assert.equal(final.expired,true);
  assert.equal(final.correct,0);
  assert.equal((await start()).state,'finished');
  advance(first.reset-final.now-100);
  assert.equal((await start('bob')).state,'closed');
  advance(100);
  assert.equal((await send()).state,'ready');
  assert.notEqual((await start()).token,first.token);
});
test('each generated problem has four distinct integer choices and a valid answer',()=>{
  for(let i=0;i<600;i++){
    const q=challenge(i%6);
    assert.equal(new Set(q.choices).size,4);
    assert.ok(q.choices.every(Number.isInteger));
    assert.ok(Number.isInteger(q.choices[q.answer]));
  }
});
test('local preview ignores supplied identity and cannot serve private source or the database',async t=>{
  const server=createProofGraphServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  for(const path of ['/server/ranked.mjs','/drizzle/0000_ranked.sql','/server/index.js']){
    assert.equal((await fetch(origin+path)).status,404);
  }
  const start=await fetch(origin+'/api/ranked',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:'{"action":"start"}'});
  const first=await start.json();
  assert.equal(first.preview,true);
  if(first.state==='active'){
    const next=await fetch(origin+'/api/ranked',{headers:{'oai-authenticated-user-id':'another-user'}});
    assert.equal((await next.json()).token,first.token);
  }
});
