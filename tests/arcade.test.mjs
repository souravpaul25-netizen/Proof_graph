import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=['evaluation.js','arcade.js','coach.js','coach-patterns.js','design.js','projects.js','ranked.js','app.js'].map(file=>fs.readFileSync(new URL('../web/'+file,import.meta.url),'utf8')).join('\n');
function setup(saved=null){
 const listeners={},store={},elements=new Map([['#app',{innerHTML:''}],['#modal-root',{innerHTML:''}]]);
 const context=vm.createContext({console,URL,Blob,FormData,Date,Math,JSON,crypto:{randomUUID:()=> 'test-id'},localStorage:{getItem:()=>saved,setItem:(key,value)=>{store[key]=value}},document:{querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn)},body:{classList:{add(){},remove(){}}}},window:{scrollTo(){},addEventListener(){},removeEventListener(){}},setTimeout,clearTimeout,setInterval,clearInterval,self:{}});
 vm.runInContext(source,context);
 const run=code=>vm.runInContext(code,context);
 const emit=(name,target)=>{for(const fn of listeners[name]||[])fn({target});};
 const click=(action,game,extra={})=>{const el={dataset:{arcadeAction:action,arcadeGame:game,...extra},tagName:'BUTTON',classList:{contains:()=>false},closest:selector=>selector.includes('data-arcade-action')?el:null};emit('click',el);};
 const note=(id,value)=>emit('input',{dataset:{arcadeNote:id},value});
 const digit=(id,index,value)=>emit('change',{id:'digit',dataset:{arcadeDigit:id,index:String(index)},value:String(value)});
 return {run,click,note,digit,emit,store,elements};
}
const solvedSudoku=[1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1];

test('all six new games route correctly and partner mode is labeled local pass-and-play',()=>{
 const {run}=setup();
 assert.equal(run('Object.keys(ARCADE_GAMES).length'),6);
 assert.equal(run('Object.values(ARCADE_GAMES).filter(g=>g.kind==="partner").length'),3);
 for(const id of ['relay','clues','navigator','sudoku','circuit','vault']){
  run(`page="arcade-${id}"`);
  assert.ok(run('renderPage()').includes('Start '+run(`ARCADE_GAMES["${id}"].title`)));
 }
 assert.ok(run('arcadeHub()').includes('pass-and-play'));
 assert.ok(run('arcadeHub()').includes('online rooms and remote multiplayer are not connected'));
});

test('Signal Relay enforces a note and hides the target through hand-off and reconstruction',()=>{
 const {run,click,note}=setup();
 click('start','relay');
 click('handoff','relay');
 assert.equal(run('arcadeState().active.relay.phase'),'brief');
 note('relay','Use the row and column positions in my instructions.');
 click('handoff','relay');
 const handoff=run('relayBoard(arcadeState().active.relay)');
 assert.ok(!handoff.includes('relay-grid'));
 assert.ok(handoff.includes('Partner B, your turn.'));
 click('ready','relay');
 const board=run('relayBoard(arcadeState().active.relay)');
 assert.equal((board.match(/relay-cell relay-0/g)||[]).length,9);
 assert.ok(!board.includes('relay-cell relay-1'));
});

test('both Relay rounds complete with swapped roles and a shared result',()=>{
 const {run,click,note}=setup();
 click('start','relay');
 for(let round=0;round<2;round++){
  if(round===1)assert.ok(run('relayBoard(arcadeState().active.relay)').includes('Partner B'));
  note('relay','Follow these exact positions and shapes for the pattern.');click('handoff','relay');click('ready','relay');
  const target=JSON.parse(run(`JSON.stringify(arcadeState().active.relay.targets[${round}])`));
  for(let i=0;i<9;i++)for(let n=0;n<target[i];n++)click('relay-cell','relay',{cell:String(i)});
  click('submit','relay');click('submit','relay');
  assert.equal(run('arcadeState().active.relay.rounds.length'),round+1);
  click('next','relay');
 }
 assert.equal(run('arcadeState().results.relay.score'),100);
 assert.equal(run('arcadeState().results.relay.kind'),'partner');
 assert.equal(run('arcadeState().active.relay'),undefined);
 assert.ok(run('arcadeResult("relay",arcadeState().results.relay)').includes('one shared score for the pair'));
});

test('Relay penalizes wrongly coloured cells and gives no points for empty matches',()=>{
 const {run}=setup();
 assert.equal(run('relayAccuracy([1,2,3,1,0,0,0,0,0],[1,2,3,1,0,0,0,0,0]).score'),100);
 assert.equal(run('relayAccuracy([1,2,3,1,0,0,0,0,0],[1,2,3,0,1,0,0,0,0]).score'),50);
 assert.equal(run('relayAccuracy([1,2,3,1,0,0,0,0,0],Array(9).fill(0)).score'),0);
});

test('Split Clues hides the other role’s private clue cards and opens all three locks',()=>{
 const {run,click,note,digit}=setup();
 click('start','clues');
 for(let round=0;round<3;round++){
  note('clues','Partner A has recorded these useful deductions.');click('handoff','clues');
  assert.ok(!run('cluesBoard(arcadeState().active.clues)').includes('split-clue-cards'));
  click('ready','clues');
  const html=run('cluesBoard(arcadeState().active.clues)');
  assert.ok(!html.includes(run(`CLUE_LOCKS[${round}].a[0]`)));
  note('clues','Partner B has recorded their complementary deductions.');click('handoff','clues');click('ready','clues');
  const code=JSON.parse(run(`JSON.stringify(CLUE_LOCKS[${round}].code)`));
  code.forEach((n,i)=>digit('clues',i,n));click('submit','clues');click('next','clues');
 }
 assert.equal(run('arcadeState().results.clues.score'),100);
 assert.equal(run('arcadeState().results.clues.evidence.length'),3);
});

test('Split Clues limits attempts and duplicate digits do not consume guesses',()=>{
 const {run,click,digit}=setup();click('start','clues');run('arcadeState().active.clues.phase="solve"');
 [1,1,1].forEach((n,i)=>digit('clues',i,n));click('submit','clues');assert.equal(run('arcadeState().active.clues.attempts'),0);
 [1,2,3].forEach((n,i)=>digit('clues',i,n));for(let i=0;i<4;i++)click('submit','clues');
 assert.equal(run('arcadeState().active.clues.attempts'),3);
 assert.equal(run('arcadeState().active.clues.rounds[0].score'),0);
 assert.equal(run('arcadeState().active.clues.rounds.length'),1);
});

test('both Navigator maps have a valid shortest route and driver walls are initially hidden',()=>{
 const {run,click,note}=setup();
 assert.equal(run('shortestRoute(NAV_MAPS[0])'),8);
 assert.equal(run('shortestRoute(NAV_MAPS[1])'),8);
 click('start','navigator');note('navigator','Go south four steps then east four steps.');click('handoff','navigator');click('ready','navigator');
 assert.ok(!run('navigatorBoard(arcadeState().active.navigator)').includes('map-cell wall'));
 click('east','navigator');
 assert.equal(run('arcadeState().active.navigator.position'),0);
 assert.equal(run('arcadeState().active.navigator.moves'),0);
 assert.equal(run('arcadeState().active.navigator.bumps'),1);
 assert.ok(run('navigatorBoard(arcadeState().active.navigator)').includes('map-cell wall'));
});

test('Navigator completes both route rounds and scores efficient joint navigation',()=>{
 const {run,click,note}=setup();click('start','navigator');
 for(let round=0;round<2;round++){
  note('navigator','Go south four steps, then go across the last row.');click('handoff','navigator');click('ready','navigator');
  for(let n=0;n<4;n++)click('south','navigator');
  for(let n=0;n<4;n++)click(round===0?'east':'west','navigator');
  assert.equal(run('arcadeState().active.navigator.phase'),'feedback');click('next','navigator');
 }
 assert.equal(run('arcadeState().results.navigator.score'),100);
 assert.equal(run('arcadeState().results.navigator.kind'),'partner');
});

test('Sudoku validates rows, columns, boxes, and givens rather than a single hardcoded answer',()=>{
 const {run}=setup();
 assert.equal(run(`sudokuValid(${JSON.stringify(solvedSudoku)})`),true);
 assert.equal(run(`sudokuValid(${JSON.stringify(solvedSudoku.map((n,i)=>i===0?2:n))})`),false);
 assert.equal(run('sudokuValid(Array(16).fill(1))'),false);
 assert.equal(run('sudokuValid(SUDOKU_GIVENS)'),false);
});

test('Sudoku user edits are saved, givens stay fixed, and failed checks affect completion points',()=>{
 const {run,click,emit}=setup();click('start','sudoku');click('submit','sudoku');
 assert.equal(run('arcadeState().active.sudoku.checks'),1);
 solvedSudoku.forEach((n,i)=>emit('change',{id:'sudoku',dataset:{sudokuCell:String(i)},value:String(n)}));
 emit('change',{id:'sudoku',dataset:{sudokuCell:'0'},value:'2'});
 assert.equal(run('arcadeState().active.sudoku.board[0]'),1);
 click('submit','sudoku');assert.equal(run('arcadeState().results.sudoku.score'),90);
});

test('Circuit Flip has cross-only toggles and computes the true minimum over switch combinations',()=>{
 const {run}=setup();
 assert.equal(run('JSON.stringify(flipCircuit(Array(9).fill(0),4))'),JSON.stringify([0,1,0,1,1,1,0,1,0]));
 assert.equal(run('circuitMinimum(flipCircuit(Array(9).fill(0),0))'),1);
 assert.equal(run('circuitMinimum(Array(9).fill(0))'),0);
 for(let n=0;n<12;n++)assert.ok(Number.isFinite(run('freshCircuit().optimal')));
});

test('Circuit completes through actual switch actions and records efficiency',()=>{
 const {run,click}=setup();click('start','circuit');
 run('arcadeState().active.circuit.board=flipCircuit(flipCircuit(Array(9).fill(0),0),8);arcadeState().active.circuit.optimal=2');
 click('flip','circuit',{cell:'0'});click('flip','circuit',{cell:'8'});
 assert.equal(run('arcadeState().results.circuit.score'),100);
});

test('Code Vault feedback separates exact from misplaced and validates unique digits',()=>{
 const {run,click,digit}=setup();
 assert.equal(run('JSON.stringify(vaultFeedback([0,1,2,3],[0,2,1,4]))'),JSON.stringify({exact:1,misplaced:2}));
 click('start','vault');[0,0,1,2].forEach((n,i)=>digit('vault',i,n));click('submit','vault');
 assert.equal(run('arcadeState().active.vault.guesses.length'),0);
 const secret=JSON.parse(run('JSON.stringify(arcadeState().active.vault.secret)'));
 secret.forEach((n,i)=>digit('vault',i,n));click('submit','vault');
 assert.equal(run('arcadeState().results.vault.score'),100);
});

test('Vault failure stops after six guesses and records zero instead of a fabricated success',()=>{
 const {run,click,digit}=setup();click('start','vault');run('arcadeState().active.vault.secret=[0,1,2,3]');
 [5,4,3,2].forEach((n,i)=>digit('vault',i,n));for(let i=0;i<7;i++)click('submit','vault');
 assert.equal(run('arcadeState().results.vault.score'),0);
 assert.equal(run('arcadeState().history.length'),1);
});

test('local attempt ranks compare only the same game and version, preserve ties, and leave core ranks unchanged',()=>{
 const {run}=setup();const before=run('JSON.stringify(puzzleEntries())');
 run(`arcadeState().history=[{game:'relay',version:ARCADE_VERSION,score:100,serial:1},{game:'relay',version:ARCADE_VERSION,score:100,serial:2},{game:'relay',version:ARCADE_VERSION,score:50,serial:3},{game:'vault',version:ARCADE_VERSION,score:100,serial:4},{game:'relay',version:'old',score:100,serial:5}]`);
 assert.equal(run('JSON.stringify(arcadeAttemptRanks("relay").map(r=>r.rank))'),'[1,1,3]');
 assert.equal(run('JSON.stringify(puzzleEntries())'),before);
});

test('partner hand-off progress survives a reload and typed notes are escaped in the recipient view',()=>{
 const {run,click,note,store}=setup();click('start','relay');note('relay','<img src=x onerror=attack()> useful instructions');click('handoff','relay');
 const saved=Object.values(store)[0];const resumed=setup(saved);
 assert.equal(resumed.run('arcadeState().active.relay.phase'),'handoff');resumed.click('ready','relay');
 const html=resumed.run('relayBoard(arcadeState().active.relay)');
 assert.ok(!html.includes('<img src=x'));
 assert.ok(html.includes('&lt;img'));
});
