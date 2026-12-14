'use strict';

// Coaching observations are derived from completed attempts, never active games.
function coachCount(value){return Number.isInteger(value)&&value>=0&&value<=100000?value:null;}
function coachRoundTotal(record,field){
 const rounds=record.metrics?.rounds;
 if(!Array.isArray(rounds)||!rounds.length||rounds.some(r=>coachCount(r?.[field])===null))return null;
 return rounds.reduce((total,r)=>total+r[field],0);
}
function coachPatternRules(id){
 const count=field=>r=>coachCount(r.metrics?.[field]);
 const rounds=field=>r=>coachRoundTotal(r,field);
 const rules={
  memory:[{key:'wrong-tiles',title:'Incorrect tile selections',unit:'incorrect selections',read:rounds('wrong'),target:'Recall one quadrant at a time. Aim for fewer incorrect selections on the next attempt.'}],
  planning:[{key:'invalid-moves',title:'Invalid tower moves',unit:'invalid moves',read:count('invalidMoves'),target:'Check the two top discs before every move. Aim for zero invalid moves in your next run.'}],
  sudoku:[{key:'failed-checks',title:'Checks before the board is ready',unit:'unsuccessful checks',read:count('failedChecks'),target:'Review all rows, columns, and boxes before checking the solution. Aim for fewer unsuccessful checks.'}],
  circuit:[{key:'extra-flips',title:'Flips beyond the shortest solution',unit:'extra flips',read:r=>{const m=coachCount(r.metrics?.moves),o=coachCount(r.metrics?.optimal);return m!==null&&o!==null&&o>0&&m>=o?m-o:null;},target:'Predict the effect of each switch before clicking. Compare your flips with the minimum for that board.'}],
  vault:[{key:'same-guess',title:'Unchanged guesses repeated',unit:'repeated guesses',read:count('repeatedGuesses'),target:'Keep a list of previous guesses. Make each new guess test a different possibility.'}],
  relay:[{key:'wrong-cells',title:'Pair reconstruction mismatches',unit:'incorrect coloured cells',read:rounds('wrong'),target:'Together, agree on coordinates and read each position and colour back. Compare the joint reconstruction afterwards.'}],
  navigator:[{key:'bumps',title:'Bumps during the shared route',unit:'bumps',read:rounds('bumps'),target:'Together, split the route into direction-and-step segments. Read each segment back before moving.'}],
  clues:[{key:'extra-guesses',title:'Locks needing more than one guess',unit:'locks needing extra guesses',read:r=>{const a=r.metrics?.rounds;return Array.isArray(a)&&a.length&&a.every(v=>coachCount(v?.attempts)!==null&&v.attempts>=1)?a.filter(v=>v.attempts>1).length:null;},target:'Together, check each proposed code against every clue before submitting it.'}]
 };
 if(id==='logic')return LOGIC_QUESTIONS.map((_,i)=>({key:'item-'+(i+1),title:'Repeated misses on logic item '+(i+1),unit:'incorrect answer',read:r=>{const questions=r.metrics?.questions;if(!Array.isArray(questions))return null;const q=questions.find(v=>v?.item===i+1);return typeof q?.correct==='boolean'?(q.correct?0:1):null;},target:'Revisit the explanation for item '+(i+1)+'. Write down the rule, then verify it with another example before repeating the game.'}));
 return rules[id]||[];
}
function coachPatterns(report=coachReport()){
 const patterns=[];
 for(const g of report.groups){
  const window=g.attempts.slice(-5);
  for(const rule of coachPatternRules(g.id)){
   const samples=window.map(r=>({value:rule.read(r),key:r.key})).filter(s=>s.value!==null);
   const latest=rule.read(g.latest),occurrences=samples.filter(s=>s.value>0).length;
   // A missing measurement is not a clean attempt, and one error is not a pattern.
   if(latest===null||samples.length<2||occurrences<2)continue;
   patterns.push({id:g.id+':'+rule.key,game:g.id,kind:g.kind,title:rule.title,status:latest>0?'repeated':'cleared',occurrences,sampleSize:samples.length,windowSize:window.length,latestValue:latest,
    evidence:occurrences+' of '+samples.length+' recent attempts with this metric recorded '+rule.unit+'. Latest: '+latest+'.',
    action:COACH_GAMES[g.id].drill,target:rule.target});
  }
 }
 return patterns.sort((a,b)=>(a.status==='cleared')-(b.status==='cleared')||b.occurrences-a.occurrences||a.id.localeCompare(b.id));
}
function coachVisiblePatterns(report){
 return coachPatterns(report).filter(p=>report.focus==='team'?p.kind==='partner':p.kind==='solo'&&(report.focus==='balanced'||COACH_GAMES[p.game].domain===report.focus));
}
function coachPatternPanel(report){
 const patterns=coachVisiblePatterns(report),shown=patterns.slice(0,6);
 return '<section class="panel coach-patterns"><div class="panel-head"><div><h2 class="panel-title">Patterns in your attempts</h2><p class="panel-subtitle">'+(report.focus==='team'?'Shared pair outcomes':'Your selected solo practice focus')+'</p></div><span class="coach-coverage">'+patterns.length+' repeated signals</span></div>'+
  (shown.length?'<div class="coach-pattern-list">'+shown.map(p=>'<article class="coach-pattern '+(p.status==='cleared'?'is-cleared':'')+'"><div class="coach-pattern-top"><span>'+esc(COACH_GAMES[p.game].title)+'</span><strong>'+(p.status==='cleared'?'Absent in latest attempt':'Repeated in recent attempts')+'</strong></div><h3>'+esc(p.title)+'</h3><p>'+esc(p.evidence)+'</p><div class="coach-pattern-exercise"><strong>Try this next</strong><p>'+esc(p.target)+'</p></div><div class="coach-pattern-actions"><button class="text-link" data-coach-action="save-pattern" data-pattern="'+p.id+'">Save this goal</button><button class="text-link" data-page="'+COACH_GAMES[p.game].route+'">Open task</button></div></article>').join('')+'</div>':'<div class="coach-pattern-empty"><h3>No repeated error pattern established.</h3><p>'+(report.records.length?'Complete another attempt at the same task to compare. Older score-only results cannot explain what caused lost points.':'Complete a game to get an initial observation. Repeat it after practice to look for a pattern.')+'</p></div>')+
  '<p class="coach-method-note">Checks the last five retained attempts per task. A signal needs the same recorded error in at least two attempts. Missing metrics are excluded. An error absent in the latest attempt is marked separately; this does not prove lasting improvement.'+(report.focus==='team'?' These are shared outcomes. The app does not identify participants across attempts, so the pair may have changed.':' Partner-game signals appear under the Partner practice focus.')+'</p></section>';
}
function coachPatternReply(report){
 const patterns=coachVisiblePatterns(report).slice(0,3);
 if(!patterns.length)return {text:'No repeated error pattern is established for this focus. I check the last five retained attempts at each task and require the same measured error in at least two. Missing gameplay metrics are not treated as success. Complete another attempt after practising, or change your focus to review partner games.',refs:[]};
 return {text:patterns.map(p=>COACH_GAMES[p.game].title+' — '+p.title+'\n'+p.evidence+(p.status==='cleared'?' This error was absent in the latest attempt.':'')+'\nTry next: '+p.target).join('\n\n')+'\n\nThese are observed task actions, not explanations of your personality or general ability.'+(report.focus==='team'?' Pair outcomes are shared; participants may differ between attempts.':''),refs:[...new Set(patterns.map(p=>p.game))]};
}
function coachProgressGroup(report){return report.groups.find(g=>g.id===coachState().chartGame)||report.priority||report.groups[0]||null;}
function coachProgressPanel(report){
 const g=coachProgressGroup(report);if(!g)return '';
 const attempts=g.attempts.slice(-10),offset=g.count-attempts.length;
 const x=i=>attempts.length===1?260:45+i*420/(attempts.length-1),y=score=>150-score*1.25;
 const pointString=attempts.map((r,i)=>x(i)+','+y(r.score)).join(' ');
 const latest=g.latest.score,best=Math.max(...g.attempts.map(r=>r.score));
 const change=g.delta===null?'Needs a second attempt':(g.delta>0?'+':'')+g.delta+' points since previous';
 return '<section class="panel coach-progress-panel"><div class="panel-head"><div><h2 class="panel-title">Progress by task</h2><p class="panel-subtitle">Compare the same game and task version.</p></div></div><div class="coach-progress-body"><label for="coach-progress-game">Choose a task</label><select id="coach-progress-game">'+report.groups.map(task=>option(task.id,task.title+(task.kind==='partner'?' · Pair':''),g.id)).join('')+'</select><div class="coach-progress-stats"><div><small>Latest score</small><strong>'+latest+'<span>/100</span></strong></div><div><small>Best retained</small><strong>'+best+'<span>/100</span></strong></div><div><small>Retained attempts</small><strong>'+g.count+'</strong></div></div><p class="coach-score-change">'+change+'</p><svg class="coach-score-chart" viewBox="0 0 500 188" role="img" aria-labelledby="coach-chart-title coach-chart-description"><title id="coach-chart-title">'+esc(g.title)+' score history</title><desc id="coach-chart-description">Last '+attempts.length+' retained '+(g.kind==='partner'?'shared pair':'solo')+' attempts. Scores in order: '+attempts.map(r=>r.score).join(', ')+'. Exact values are also in the table below.</desc>'+[0,50,100].map(score=>'<line class="chart-grid" x1="40" y1="'+y(score)+'" x2="473" y2="'+y(score)+'"/><text class="chart-axis" x="31" y="'+(y(score)+4)+'" text-anchor="end">'+score+'</text>').join('')+(attempts.length>1?'<polyline class="chart-score-line" points="'+pointString+'"/>':'')+attempts.map((r,i)=>'<circle class="chart-score-point" cx="'+x(i)+'" cy="'+y(r.score)+'" r="4"><title>Attempt '+(offset+i+1)+': '+r.score+'/100</title></circle><text class="chart-axis" x="'+x(i)+'" y="171" text-anchor="middle">'+(offset+i+1)+'</text>').join('')+'</svg><details class="coach-score-table"><summary>View exact scores</summary><div class="coach-table-scroll"><table><caption>'+esc(g.title)+' — last '+attempts.length+' retained attempts</caption><thead><tr><th scope="col">Attempt</th><th scope="col">Score</th><th scope="col">Recorded</th></tr></thead><tbody>'+attempts.map((r,i)=>'<tr><th scope="row">'+(offset+i+1)+'</th><td>'+r.score+'/100</td><td>'+esc(coachAttemptDate(r.at))+'</td></tr>').join('')+'</tbody></table></div></details><p class="coach-method-note">'+(g.id==='coding'?'Only the latest coding submission is retained. A coding trend is not available.':g.count===1?'One attempt is one observation. Repeat this task to compare a change.':'Scores describe these attempts. Starting boards and familiarity can affect results.')+(g.kind==='partner'?' These are pair scores. The app does not identify partners across attempts; a different pair may have played.':'')+'</p></div></section>';
}
function coachAttemptDate(at){return Number.isFinite(at)&&at>0&&!Number.isNaN(new Date(at).getTime())?new Date(at).toLocaleString('en-IN'):'Not recorded';}
function coachSavePattern(patternId){
 const report=coachReport(),p=coachPatterns(report).find(v=>v.id===patternId);if(!p)return;
 const g=report.groups.find(v=>v.id===p.game);
 coachState().plan={game:p.game,goal:p.target,baseline:g.latest.score,metricBaseline:p.latestValue,pattern:p.id,createdAt:Date.now(),practised:false};
 save();render();
}
function coachResultTip(id){
 const g=coachReport().groups.find(v=>v.id===id);if(!g)return '';
 return '<section class="coach-result-tip"><div><span class="passport-tag">PROOFGUIDE · YOUR NEXT STEP</span><h3>'+(g.kind==='partner'?'Practise together with a clear goal.':'Turn this result into practice.')+'</h3><p>'+esc(coachObservation(g))+'</p><p><strong>Try next:</strong> '+esc(g.drill)+'</p></div><button class="button" data-coach-action="review-result" data-game="'+id+'">Review with my coach</button></section>';
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-coach-action]');if(!el)return;
 if(el.dataset.coachAction==='save-pattern')coachSavePattern(el.dataset.pattern);
 if(el.dataset.coachAction==='review-result'&&Object.hasOwn(COACH_GAMES,el.dataset.game)){
  coachState().chartGame=el.dataset.game;coachState().focus=COACH_GAMES[el.dataset.game].domain;save();navigate('coach');
 }
});
document.addEventListener('change',event=>{
 if(event.target.id!=='coach-progress-game'||!coachReport().groups.some(g=>g.id===event.target.value))return;
 coachState().chartGame=event.target.value;save();renderAndFocus('#coach-progress-game');
});
