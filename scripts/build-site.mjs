import './build-standalone.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
const assets={};
for(const file of fs.readdirSync(path.join(root,'web'))){
  const type=types[path.extname(file)];
  if(type) assets['/'+file]={type,body:read('web/'+file)};
}
const out=path.join(root,'dist');
fs.mkdirSync(path.join(out,'server'),{recursive:true});
fs.mkdirSync(path.join(out,'.openai'),{recursive:true});
fs.copyFileSync(path.join(root,'.openai/hosting.json'),path.join(out,'.openai/hosting.json'));
fs.cpSync(path.join(root,'drizzle'),path.join(out,'drizzle'),{recursive:true});
fs.writeFileSync(path.join(out,'server/index.js'),[
  'const PUBLIC_ASSETS='+JSON.stringify(assets)+';',
  read('server/ranked.mjs').replaceAll('export function ','function ').replaceAll('export async function ','async function '),
  read('server/worker.mjs')
].join('\n'));
