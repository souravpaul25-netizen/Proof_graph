'use strict';

let roundData=null, roundPending=false, roundError='', roundTimer, roundEnd=0;

function rankedEntry() {
  return `<section class="rank-promo" aria-label="Daily ranked assessment">
    <div class="rank-icon">${icon('shield')}</div>
    <div><h2>Daily ranked assessment</h2><p>Six questions · Six minutes · One attempt per account. Only this assessment counts toward your daily rank.</p></div>
    <button class="button" data-page="ranked">View assessment ${icon('chevron')}</button>
  </section>`;
}
function roundTime(){
  const secs=Math.max(0,Math.ceil((roundEnd-performance.now())/1000));
  return Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
}
function roundPanel() {
  const r=roundData;
  if(roundError) return `<p role="alert">${esc(roundError)}</p><button class="button" data-round="refresh">Check status</button>`;
  if(!r) return '<p role="status">Checking today’s attempt…</p>';
  const note=r.preview?'<p class="rank-preview">Local preview · This result stays on the development server and resets when it restarts.</p>':'';
  const info=r.message?`<p role="status" class="rank-preview">${esc(r.message)}</p>`:'';
  const disabled=roundPending?'disabled':'';
  if(r.state==='active'){
    const q=r.question;
    return `${note}${info}<div class="round-meta"><strong>${esc(q.skill)} · ${r.step+1} of ${r.total}</strong>
      <span role="timer" aria-label="Time remaining">${icon('clock')} <span id="round-time">${roundTime()}</span></span></div>
      <progress value="${r.step}" max="${r.total}" aria-label="Answers submitted"></progress>
      <h2 id="round-prompt" tabindex="-1">${esc(q.prompt)}</h2>${q.code?`<pre>${esc(q.code)}</pre>`:''}
      <form id="round-form"><fieldset ${disabled}><legend>Choose one answer</legend>
        <div class="round-options">${q.choices.map((value,i)=>`<label><input type="radio" required name="choice" value="${i}"><span>${esc(String(value))}</span></label>`).join('')}</div>
      </fieldset>
      <div class="round-foot"><span>Submitted answers are final.</span><button class="button primary" ${disabled}>${roundPending?'Saving…':r.step+1===r.total?'Submit assessment':'Lock answer and continue'}</button></div></form>`;
  }
  if(r.state==='finished') return `${note}${info}<div class="round-meta">${r.expired?'Time is up':'Assessment complete'} · ${esc(r.day)} IST</div>
    <h2>${r.correct} of ${r.total} correct</h2>
    <p>You answered ${r.answered} of ${r.total} questions. Unanswered questions earn zero points.</p>
    <div class="rank-result"><strong>Rank ${r.placement} of ${r.participants}</strong><p>Based on completed and expired attempts today. Equal scores share a rank.</p></div>
    <div class="round-foot"><span>New assessment at midnight IST.</span><button class="button" data-round="refresh" ${disabled}>Refresh rank</button></div>`;
  if(r.state==='closed') return `${note}<h2>Today’s entry window has closed</h2><p>The next six-minute assessment opens at midnight IST.</p>`;
  return `${note}${info}<div class="round-meta">${icon('shield')} Daily challenge · ${esc(r.day)} IST</div>
    <h2>Six questions in six minutes</h2>
    <p>Solve logic puzzles, plan tasks and trace short code samples. Work independently, without outside help or AI.</p>
    <ol class="round-rules">
      <li>One attempt per signed-in account each day. Entry closes six minutes before midnight IST.</li>
      <li>The timer keeps running if you leave. Return here to resume. Each answer locks when submitted.</li>
      <li>The server checks your answers and saves your score. Each correct answer earns one point. Ties share a rank.</li>
    </ol><div class="round-foot"><span>No camera or screen recording.</span><button class="button primary" data-round="start" ${disabled}>${roundPending?'Starting…':'Start assessment'}</button></div>`;
}
function rankedPage() {
  const offline=window.location?.protocol==='file:';
  return heading('Daily ranked assessment','Your daily rank is separate from local practice scores.','','SKILL CHECK')+
    `<section class="panel round-card" id="round-card">${offline?'<h2>Practice mode</h2><p>Ranked attempts require the signed-in website.</p><a class="button primary" href="https://proofgraph-rivu.raktimmedhara.chatgpt.site">Open ProofGraph</a>':roundPanel()}</section>`;
}
function roundViewChanged(){
  clearInterval(roundTimer);
  if(page!=='ranked'){roundData=null;roundError='';return;}
  if(window.location?.protocol==='file:')return;
  if(!roundData && !roundError && !roundPending) syncRound();
  else roundClock();
}
function roundClock(){
  clearInterval(roundTimer);
  if(roundData?.state!=='active'||roundError||roundPending)return;
  roundTimer=setInterval(()=>{
    const label=document.querySelector('#round-time');
    if(!label||page!=='ranked'){clearInterval(roundTimer);return;}
    label.textContent=roundTime();
    if(performance.now()>=roundEnd){clearInterval(roundTimer);syncRound();}
  },250);
}
async function syncRound(action){
  if(roundPending||page!=='ranked')return;
  roundPending=true;
  roundError='';
  clearInterval(roundTimer);
  const panel=document.querySelector('#round-card');
  if(panel)panel.innerHTML=roundPanel();
  try{
    const response=await fetch('/api/ranked',{cache:'no-store',signal:AbortSignal.timeout(12000),
      ...(action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)}:{})});
    if(!response.ok) throw new Error();
    const current=await response.json();
    if(page!=='ranked')return;
    roundData=current;
    if(current.state==='active') roundEnd=performance.now()+Math.max(0,current.deadline-current.now);
  }catch{
    if(page==='ranked')roundError='Unable to confirm the attempt. Check your connection and sign-in, then check status. An active timer continues.';
  }finally{
    roundPending=false;
    if(page==='ranked'){
      const card=document.querySelector('#round-card');
      if(card)card.innerHTML=roundPanel();
      roundClock();
      if(action)document.querySelector('#round-prompt')?.focus();
    }
  }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-round]');
  if(button)syncRound(button.dataset.round==='start'?{action:'start'}:null);
});
document.addEventListener('submit',event=>{
  if(event.target.id!=='round-form')return;
  event.preventDefault();
  if(!roundPending && roundData?.state==='active'){
    const selection=new FormData(event.target).get('choice');
    if(selection!==null)syncRound({action:'answer',token:roundData.token,choice:Number(selection)});
  }
});
