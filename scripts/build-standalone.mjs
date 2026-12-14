import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let html=fs.readFileSync(path.join(root,'web/index.html'),'utf8');
html=html.replace(/  <link[^>]*>\r?\n/g,'');
html=html.replace(/  <script src="([^"]+)" defer><\/script>/g,(_,file)=>{
 const source=fs.readFileSync(path.join(root,'web',file),'utf8');
 new vm.Script(source,{filename:file});
 return '<script defer>'+source.replace(/<\/script/gi,'<\\/script')+'</script>';
});
// Inline defer scripts are not deferred by browsers. Move all scripts after the DOM.
const scripts=[];
html=html.replace(/<script defer>([\s\S]*?)<\/script>/g,(_,code)=>{scripts.push(code);return '';});
const css=['styles.css','evaluation.css','arcade.css','coach.css','design.css','projects.css','ranked.css'].map(file=>fs.readFileSync(path.join(root,'web',file),'utf8')).join('\n');
html=html.replace('</head>','<style>'+css+'</style></head>');
html=html.replace('</body>',scripts.map(code=>'<script>'+code+'</script>').join('\n')+'</body>');
if(html.includes('src="app.js"')||html.includes('href="evaluation.css"'))throw new Error('Unbundled asset found');
fs.writeFileSync(path.join(root,'ProofGraph.html'),html);
console.log('Built ProofGraph.html ('+Buffer.byteLength(html)+' bytes), with games and rankings.');
