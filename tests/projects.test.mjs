import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const index=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const sources=[...index.matchAll(/<script src="([^"]+)"/g)].map(([,name])=>
  fs.readFileSync(new URL('../dist/'+name,import.meta.url),'utf8'));

function appWithProjects(projects) {
  const elements={'#app':{},'#modal-root':{}};
  const context=vm.createContext({
    document:{querySelector:s=>elements[s],addEventListener(){},body:{classList:{add(){},remove(){}}}},
    window:{scrollTo(){}},localStorage:{getItem:key=>key==='proofgraph-demo-v1'?JSON.stringify({projects}):null,setItem(){}},
    setInterval,clearInterval,Date,Math,JSON,URL,Blob,FormData
  });
  const run=code=>vm.runInContext(code,context);
  for(const source of sources)run(source);
  run('let captured;download=(name,content)=>{captured=content}');
  return run;
}

test('personal proof cards work with a repository alone and keep coding evidence after submission',()=>{
  const run=appWithProjects([{url:'github.com/sample-user/Example.git?ref=home',contribution:'Search and filtering'}]);
  const html=run('passport()');
  assert.match(html,/href="https:\/\/github.com\/sample-user\/Example" target="_blank" rel="noopener noreferrer"/);
  assert.match(html,/Download proof card/);
  const card=JSON.parse(run('proofDownload();captured'));
  assert.deepEqual(card.projects,[{name:'Example',url:'https://github.com/sample-user/Example',contribution:'Search and filtering'}]);
  assert.equal(card.correctnessScore,undefined);
  const next=JSON.parse(run('state.submission={at:10,passed:4,total:8,results:[]};proofDownload();captured'));
  assert.equal(next.correctnessScore,50);
  assert.deepEqual(next.projects,card.projects);
});

test('project identity stays out of blind reviews, CSV exports, ranks, and coaching requests',()=>{
  const run=appWithProjects([{url:'https://github.com/unique-contributor/project',name:'Identifying title',contribution:'Identifying summary'}]);
  assert.match(run('passport()'),/unique-contributor/);
  for(const expression of ['overview()','talent()','puzzleRankings()','JSON.stringify(coachPayload())','toast=()=>{};exportEvidence();captured']){
    assert.doesNotMatch(run(expression),/unique-contributor|Identifying title|Identifying summary/);
  }
});

test('stored projects reject unsafe links and duplicates and escape user text in the card and edit form',()=>{
  const bad=['javascript:alert(1)','https://github.com.fake.org/a/b','https://github.com@bad.test/a/b','https://github.com/a','https://github.com/a/..','https://github.com/a/b/issues'];
  const run=appWithProjects([...bad.map(url=>({url})),{url:'github.com/valid/repo',name:'"><img src=x>',contribution:'</textarea><script>bad()</script>'},{url:'https://github.com/Valid/Repo.git/'}]);
  assert.equal(run('state.projects.length'),1);
  for(const html of [run('passport()'),run('projectDialog(0);document.querySelector("#modal-root").innerHTML')]){
    assert.doesNotMatch(html,/<img src=x>|<script>bad/);
    assert.match(html,/&lt;img src=x&gt;/);
  }
});
