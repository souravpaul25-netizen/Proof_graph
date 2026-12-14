import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { ranked } from './ranked.mjs';

export function previewDatabase(){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_ranked.sql',import.meta.url),'utf8'));
  return {
    prepare(sql){
      const stmt=sqlite.prepare(sql);
      return {bind:(...args)=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})};
    },
    close:()=>sqlite.close()
  };
}

export function localRanked(){
  const db=previewDatabase();
  return async (req,res)=>{
    const host=req.headers.host;
    if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)){
      res.writeHead(403); res.end(); return;
    }
    const request=new Request('http://'+host+'/api/ranked',{
      method:req.method,headers:req.headers,
      ...(req.method==='POST'?{body:req,duplex:'half'}:{})
    });
    const response=await ranked(request,db,'local-preview',{preview:true});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(await response.text());
  };
}
