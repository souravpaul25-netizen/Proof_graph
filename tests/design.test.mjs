import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../dist/design.js',import.meta.url),'utf8');
function setup({systemReduced=false,saved=false,blockedStorage=false}={}){
 const attrs={},store={},listeners={},media={matches:systemReduced,addEventListener:(name,fn)=>{media.onchange=fn}};
 let focused=0;
 const control={outerHTML:'',focus(){focused++;}};
 const doc={documentElement:{setAttribute:(name,value)=>{attrs[name]=value}},querySelector:()=>control,addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn)}};
 const context=vm.createContext({document:doc,window:{matchMedia:()=>media},localStorage:{getItem(){if(blockedStorage)throw new Error('blocked');return String(saved);},setItem(key,value){if(blockedStorage)throw new Error('blocked');store[key]=value;}},icon:()=>'<svg></svg>'});
 vm.runInContext(source,context);
 return {run:code=>vm.runInContext(code,context),attrs,store,control,media,focusCount:()=>focused,click(){const button={};for(const fn of listeners.click||[])fn({target:{closest:()=>button}});}};
}

test('motion preference defaults to the device and follows changes while the app is open',()=>{
 const app=setup({systemReduced:true});
 assert.equal(app.attrs['data-motion'],'reduced');
 assert.match(app.run('motionControl()'),/aria-pressed="true"/);
 assert.match(app.run('motionControl()'),/disabled/);
 app.click();
 assert.equal(app.attrs['data-motion'],'reduced');
 assert.deepEqual(app.store,{});
 app.media.matches=false;app.media.onchange();
 assert.equal(app.attrs['data-motion'],'full');
 assert.match(app.control.outerHTML,/aria-pressed="false"/);
});

test('user motion control persists separately and restores keyboard focus',()=>{
 const app=setup();
 app.click();
 assert.equal(app.attrs['data-motion'],'reduced');
 assert.equal(app.store['proofgraph-reduced-motion'],'true');
 assert.equal(app.focusCount(),1);
 assert.match(app.control.outerHTML,/Motion off/);
 app.click();
 assert.equal(app.attrs['data-motion'],'full');
 assert.equal(app.store['proofgraph-reduced-motion'],'false');
 assert.deepEqual(Object.keys(app.store),['proofgraph-reduced-motion']);
 const reloaded=setup({saved:true});
 assert.equal(reloaded.attrs['data-motion'],'reduced');
});

test('motion control still works when local saving is unavailable',()=>{
 const app=setup({blockedStorage:true});
 assert.equal(app.attrs['data-motion'],'full');
 assert.doesNotThrow(()=>app.click());
 assert.equal(app.attrs['data-motion'],'reduced');
 assert.match(app.control.outerHTML,/Motion off/);
});

test('page entrance runs only for a new route or workspace and never during repeated game renders',()=>{
 const app=setup();
 assert.equal(app.run('routePresentation("game-memory","candidate")'),'pg-enter');
 assert.equal(app.run('routePresentation("game-memory","candidate")'),'');
 assert.equal(app.run('routePresentation("game-memory","candidate")'),'');
 assert.equal(app.run('routePresentation("coach","candidate")'),'pg-enter');
 app.click();
 assert.equal(app.run('routePresentation("evaluation","candidate")'),'');
 app.click();
 assert.equal(app.run('routePresentation("evaluation","candidate")'),'');
 assert.equal(app.run('routePresentation("evaluation","recruiter")'),'pg-enter');
});
