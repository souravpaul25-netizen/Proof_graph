import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../web/evaluation.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/arcade.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/coach.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/coach-patterns.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/design.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/projects.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/ranked.js',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('../web/app.js',import.meta.url),'utf8');
function setup(){
 const elements=new Map([['#app',{innerHTML:''}],['#modal-root',{innerHTML:''}]]); const listeners={};
 const context=vm.createContext({console,URL,Blob,FormData,Date,Math,JSON,crypto:{randomUUID:()=> 'test-id'},localStorage:{getItem:()=>null,setItem:()=>{}},document:{querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn)},body:{classList:{add(){},remove(){}}}},window:{scrollTo(){},addEventListener(){},removeEventListener(){}},setTimeout,clearTimeout,setInterval,clearInterval,self:{}});
 vm.runInContext(source,context);
 return {context,elements,run:code=>vm.runInContext(code,context),click:(action,extra={})=>{const el={dataset:{gameAction:action,...extra},tagName:'BUTTON',classList:{contains:()=>false},closest:selector=>selector.includes('data-game-action')?el:null}; for(const fn of listeners.click||[])fn({target:el});}};
}

test('weighted proof scores use the published rubric and total 100 percent',()=>{
 const {run}=setup();
 assert.equal(run('rubric.reduce((n,r)=>n+r.weight,0)'),100);
 assert.equal(run('score(candidates.find(c=>c.id==="P-103"))'),87);
 assert.equal(run('score(candidates.find(c=>c.id==="P-104"))'),93);
});

test('blind board and anonymous export data contain no fictional identities',()=>{
 const {run}=setup();
 const html=run('candidateRows()');
 const identities=JSON.parse(run('JSON.stringify(fictionalIdentities)'));
 for(const identity of Object.values(identities)){
  assert.ok(!html.includes(identity.name));
  assert.ok(!html.includes(identity.college));
 }
 assert.ok(html.includes('P-103'));
});

test('reveal status requires a prior shortlist even with a reveal timestamp',()=>{
 const {run}=setup();
 run('state.reveals["P-103"]=Date.now()');
 assert.equal(run('isRevealed("P-103")'),false);
 run('state.shortlists["P-103"]={reason:"Strong debugging evidence",at:Date.now()}');
 assert.equal(run('isRevealed("P-103")'),true);
});

test('filters and score sorting return the expected candidates',()=>{
 const {run}=setup();
 assert.equal(run('filteredCandidates()[0].id'),'P-104');
 run('query="P-103"');
 assert.equal(run('filteredCandidates().length'),1);
 run('query="";skillFilter="Testing"');
 assert.equal(run('filteredCandidates().length'),2);
 run('skillFilter="all";sortBy="id"');
 assert.equal(run('filteredCandidates()[0].id'),'P-101');
});

test('actual runner passes all eight reference cases and detects the broken starter',()=>{
 const {run}=setup();
 run('assessmentWorker();self.postMessage=results=>{globalThis.results=results};self.onmessage({data:{tests:testCases,code:referenceCode}})');
 assert.equal(run('results.filter(r=>r.pass).length'),8);
 run('self.onmessage({data:{tests:testCases,code:starterCode}})');
 assert.ok(run('results.filter(r=>r.pass).length')<8);
 assert.equal(run('results.find(r=>r.name==="Duplicate order IDs").pass'),false);
 assert.equal(run('results.find(r=>r.name==="Missing items").pass'),false);
});

test('runner reports syntax errors instead of crashing',()=>{
 const {run}=setup();
 run('assessmentWorker();self.postMessage=results=>{globalThis.results=results};self.onmessage({data:{tests:testCases,code:"function {"}})');
 assert.equal(run('results.length'),8);
 assert.equal(run('results.every(r=>r.pass===false)'),true);
 assert.ok(run('results[0].error.length')>0);
});

test('candidate practice result does not invent a full hiring score',()=>{
 const {run}=setup();
 run('state.submission={passed:7,total:8,results:[{name:"Example",pass:true}],explanation:"Fixed duplicated order IDs and counted item quantities.",runs:1,assisted:true}');
 const html=run('passport()');
 assert.ok(html.includes('Practice correctness score'));
 assert.ok(html.includes('Still pending human review'));
 assert.ok(html.includes('assisted practice attempt'));
 assert.ok(!html.includes('Verified candidate'));
});

test('all main views render and user-entered role content is escaped',()=>{
 const {run}=setup();
 for(const view of ['overview','talent','roles','sprints','shortlisted','activity','assessment','passport']){
  assert.ok(run(`${view}()`).length>200);
 }
 run('state.roles.push({id:"x",title:"<img src=x onerror=alert(1)>",description:"<script>attack</script>"})');
 const html=run('roles()');
 assert.ok(!html.includes('<img src=x'));
 assert.ok(html.includes('&lt;img'));
 assert.ok(!html.includes('<script>attack'));
});

test('logic scores reward correctness and tier boundaries are explicit',()=>{
 const {run}=setup();
 assert.equal(run('logicScore(LOGIC_QUESTIONS.map(q=>q.answer))'),100);
 assert.equal(run('logicScore([null,null,null,null,null,null])'),0);
 assert.equal(run('performanceTier(90)'),'Diamond');
 assert.equal(run('performanceTier(89.9)'),'Platinum');
 assert.equal(run('performanceTier(80)'),'Platinum');
 assert.equal(run('performanceTier(70)'),'Gold');
 assert.equal(run('performanceTier(55)'),'Silver');
 assert.equal(run('performanceTier(40)'),'Bronze');
 assert.equal(run('performanceTier(0)'),'Explorer');
});

test('memory scoring prevents extra guesses from improving the result',()=>{
 const {run}=setup();
 assert.equal(run('memoryRoundScore([1,2,3,4],[1,2,3,4])'),100);
 assert.equal(run('memoryRoundScore([1,2,3,4],[1,2,3,5])'),50);
 assert.equal(run('memoryRoundScore([1,2,3,4],[5,6,7,8])'),0);
 assert.equal(run('memoryRoundScore([1,2,3,4],[1,1,1,1])'),25);
 assert.equal(run('memoryRoundScore([1,2,3,4],[])'),0);
});

test('tower validates legal moves and penalizes invalid destinations',()=>{
 const {run}=setup();
 run('startPuzzle("planning");chooseTowerPeg(evaluations().active.planning,0);chooseTowerPeg(evaluations().active.planning,2)');
 assert.equal(run('evaluations().active.planning.moves'),1);
 run('chooseTowerPeg(evaluations().active.planning,0);chooseTowerPeg(evaluations().active.planning,2)');
 assert.equal(run('evaluations().active.planning.illegal'),1);
 assert.equal(run('evaluations().active.planning.moves'),1);
 assert.equal(run('evaluations().active.planning.pegs[0].at(-1)'),2);
 assert.equal(run('planningScore(7,0)'),100);
 assert.equal(run('planningScore(9,0)'),78);
 assert.equal(run('planningScore(7,1)'),88);
});

test('ranking ties share positions, incomplete profiles are excluded, and categories sort independently',()=>{
 const {run}=setup();
 const data=JSON.stringify([{id:'X',logic:100,memory:100,planning:70},{id:'Y',logic:90,memory:90,planning:90},{id:'Z',logic:80,memory:80,planning:80},{id:'Incomplete',logic:100}]);
 const rows=JSON.parse(run(`JSON.stringify(rankedEntries(${data}))`));
 assert.deepEqual(rows.map(r=>r.rank),[1,1,3]);
 assert.equal(rows[0].value,90);
 assert.equal(run(`rankedEntries(${data},'logic')[0].id`),'X');
 assert.equal(run('puzzleEntries().some(e=>e.id==="P-107")'),false);
});

test('Pattern Lab can be completed through actual game actions and locks answers before feedback',()=>{
 const {run,click}=setup();
 click('start',{game:'logic'});
 for(let i=0;i<6;i++){
  const choice=run(`LOGIC_QUESTIONS[${i}].answer`);
  click('logic-choice',{choice:String(choice)});
  click('logic-lock');
  click('logic-choice',{choice:String((choice+1)%4)});
  assert.equal(run('evaluations().active.logic.choice'),choice);
  click('logic-next');
 }
 assert.equal(run('evaluations().results.logic.score'),100);
 assert.equal(run('evaluations().active.logic'),undefined);
 assert.equal(run('evaluations().history.length'),1);
 assert.ok(run('puzzlePage("logic")').includes('How you earned this score'));
});

test('Grid Recall hides its target markers during recall and records all three rounds',()=>{
 const {run,click}=setup();
 click('start',{game:'memory'});
 for(let round=0;round<3;round++){
  const cells=JSON.parse(run(`JSON.stringify(evaluations().active.memory.boards[${round}])`));
  assert.equal(new Set(cells).size,round+4);
  click('memory-hide');
  const html=run('memoryBoard(evaluations().active.memory)');
  assert.ok(!html.includes(' lit'));
  assert.ok(!html.includes(', marked'));
  for(const cell of cells)click('memory-tile',{cell:String(cell)});
  click('memory-submit');
  click('memory-submit');
  assert.equal(run('evaluations().active.memory.rounds.length'),round+1);
  click('memory-next');
 }
 assert.equal(run('evaluations().results.memory.score'),100);
});

test('Tower Planner completes in seven moves and unlocks your rank only after the full suite',()=>{
 const {run,click}=setup();
 run('evaluations().results.logic={version:PUZZLE_VERSION,score:100};evaluations().results.memory={version:PUZZLE_VERSION,score:100}');
 assert.equal(run('yourPuzzleScore()'),null);
 click('start',{game:'planning'});
 for(const [from,to] of [[0,2],[0,1],[2,1],[0,2],[1,0],[1,2],[0,2]]){
  click('tower-peg',{peg:String(from)});click('tower-peg',{peg:String(to)});
 }
 assert.equal(run('evaluations().results.planning.score'),100);
 assert.equal(run('yourPuzzleScore()'),100);
 assert.equal(run('puzzleEntries().find(e=>e.id==="P-107").rank'),1);
 assert.ok(run('puzzleRankings()').includes('You · latest local results'));
});

test('a replay keeps the old result while in progress and uses the latest score on completion',()=>{
 const {run,click}=setup();
 run('evaluations().results.logic={version:PUZZLE_VERSION,score:100}');
 click('start',{game:'logic'});
 assert.equal(run('evaluations().results.logic.score'),100);
 for(let i=0;i<6;i++){
  const wrong=run(`(LOGIC_QUESTIONS[${i}].answer+1)%4`);
  click('logic-choice',{choice:String(wrong)});click('logic-lock');click('logic-next');
 }
 assert.equal(run('evaluations().results.logic.score'),0);
});

test('evaluation routes, game stages, progress, and rank views render without identity signals',()=>{
 const {run}=setup();
 for(const route of ['evaluation','rankings','game-logic','game-memory','game-planning']){
  run(`page=${JSON.stringify(route)}`);
  const html=run('renderPage()');
  assert.ok(html.length>500);
  assert.ok(!html.includes('Aisha Verma'));
  assert.ok(!html.includes('Regional State Engineering College'));
 }
 for(const id of ['logic','memory','planning']){
  run(`startPuzzle(${JSON.stringify(id)})`);
  assert.ok(run(`puzzlePage(${JSON.stringify(id)})`).includes('game-play'));
 }
});
