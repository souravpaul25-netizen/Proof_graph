'use strict';

// Presentation preferences stay separate from assessment state and scoring.
const MOTION_KEY='proofgraph-reduced-motion';
const systemMotion=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
let reducedMotion=false,lastPresentationRoute='';
try{reducedMotion=localStorage.getItem(MOTION_KEY)==='true';}catch{}
function motionIsReduced(){return reducedMotion||Boolean(systemMotion?.matches);}
function applyMotionPreference(){document.documentElement?.setAttribute('data-motion',motionIsReduced()?'reduced':'full');}
function routePresentation(route,view){
 const key=view+':'+route,changed=key!==lastPresentationRoute;
 lastPresentationRoute=key;
 return changed&&!motionIsReduced()?'pg-enter':'';
}
function motionControl(){
 const reduced=motionIsReduced(),system=Boolean(systemMotion?.matches);
 const glyph=reduced?'<path d="M6 5v14M12 5v14"/>':'<path d="m7 4 12 8-12 8Z"/>';
 return '<button class="motion-control" data-design-action="motion" type="button" aria-label="Reduce animations" aria-pressed="'+reduced+'" title="'+(system?'Reduced motion follows your device preference.':reduced?'Animations reduced. Enable decorative motion.':'Reduce decorative animations.')+'" '+(system?'disabled':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+glyph+'</svg><span>Motion '+(reduced?'off':'on')+'</span></button>';
}
function syncMotionControl(){
 applyMotionPreference();
 const control=document.querySelector('[data-design-action="motion"]');
 if(control)control.outerHTML=motionControl();
}
applyMotionPreference();
systemMotion?.addEventListener?.('change',syncMotionControl);
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-design-action="motion"]');
 if(!button||systemMotion?.matches)return;
 reducedMotion=!reducedMotion;
 try{localStorage.setItem(MOTION_KEY,String(reducedMotion));}catch{}
 syncMotionControl();
 document.querySelector('[data-design-action="motion"]')?.focus();
});

function proofHeroArt(){
 return '<div class="proof-art" aria-hidden="true"><div class="proof-art-orbit orbit-one"></div><div class="proof-art-orbit orbit-two"></div><div class="proof-art-grid"></div><div class="proof-art-paper"><div class="proof-art-paper-top">'+icon('graph')+'<span>PROOF OF POTENTIAL</span></div><div class="proof-art-lines"><i></i><i></i><i></i></div><div class="proof-art-bars"><i></i><i></i><i></i><i></i><i></i></div><div class="proof-art-stamp">'+icon('checkCircle')+'Work speaks.</div></div><div class="proof-art-chip chip-thinking">'+icon('diamond')+'Problem solving</div><div class="proof-art-chip chip-team">'+icon('users')+'Teamwork</div><span class="proof-art-dot dot-one"></span><span class="proof-art-dot dot-two"></span></div>';
}
function gameCover(id){
 const covers={
  logic:'<div class="art-logic"><i></i><i></i><i></i><span>?</span></div>',
  memory:'<div class="art-memory">'+Array.from({length:16},(_,i)=>'<i class="'+([1,4,7,10,13].includes(i)?'is-lit':'')+'"></i>').join('')+'</div>',
  planning:'<div class="art-tower"><b></b><i></i><i></i><i></i><span></span></div>',
  coding:'<div class="art-code"><div><i></i><i></i><i></i></div><b>&lt;/&gt;</b><span></span><span></span><span></span></div>',
  relay:'<div class="art-relay"><div><i></i><i></i><i></i></div><div><i></i><i></i><i></i></div><span>'+icon('users')+'</span></div>',
  clues:'<div class="art-lock">'+icon('lock')+'<div><i></i><i></i><i></i></div></div>',
  navigator:'<div class="art-map">'+Array.from({length:25},(_,i)=>'<i class="'+([0,5,10,11,12,17,22,23,24].includes(i)?'is-path':'')+'"></i>').join('')+'<span>'+icon('globe')+'</span></div>',
  sudoku:'<div class="art-sudoku">'+Array.from({length:16},(_,i)=>'<span>'+({0:'1',3:'4',5:'3',10:'2',12:'4',15:'1'}[i]||'')+'</span>').join('')+'</div>',
  circuit:'<div class="art-circuit">'+Array.from({length:9},(_,i)=>'<i class="'+([0,4,8].includes(i)?'is-lit':'')+'">'+(i===4?icon('spark'):'')+'</i>').join('')+'</div>',
  vault:'<div class="art-vault"><span>'+icon('hex')+'</span><div><i></i><i></i><i></i><i></i></div></div>'
 };
 if(!Object.hasOwn(covers,id))return '';
 return '<div class="game-cover cover-'+id+'" aria-hidden="true"><span class="cover-orbit"></span><span class="cover-orbit second-orbit"></span>'+covers[id]+'<span class="cover-corner">PROOF / PLAY</span></div>';
}
