// Only public fields of the current question leave the server.
const COUNT = 6, DURATION = 360000, DAY = 86400000, IST = 19800000;
const rand = (min, max) => min + crypto.getRandomValues(new Uint32Array(1))[0] % (max-min+1);

function shuffle(items) {
  for (let i=items.length-1; i>0; i--) {
    const j=rand(0,i);
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}

export function challenge(step) {
  function question(skill, prompt, answer, alternatives, code='') {
    const options=new Set([answer,...alternatives]);
    for(let offset=1; options.size<4; offset++) options.add(answer+offset);
    const choices=shuffle([...options].slice(0,4));
    return {skill,prompt,code,choices,answer:choices.indexOf(answer)};
  }
  const a=rand(3,11), b=rand(2,6), c=rand(4,12);
  switch (step) {
    case 0: {
      let x=a;
      const series=[x];
      for(let i=0;i<5;i++) series.push(x+=b+i*c);
      return question('Patterns','The gaps increase by the same amount each time. What comes next?',
        x,[x-c,x+b,x+c],series.slice(0,-1).join('   ·   ')+'   ·   ?');
    }
    case 1: {
      const batches=rand(3,7), capacity=a+b, remaining=rand(1,capacity-1);
      const jobs=(batches-1)*capacity+remaining;
      return question('Planning',jobs+' jobs run in batches of up to '+capacity+'. Each batch takes '+c+
        ' minutes. Setup takes '+b+' minutes between consecutive batches. How many minutes in total?',
        batches*c+(batches-1)*b,[batches*(c+b),batches*c,(batches-1)*(c+b)]);
    }
    case 2: {
      const nums=shuffle([a*b,a*b+1,c*b,c*b-1,b]);
      const sum=nums.reduce((s,v)=>s+(v%b===0?v/b:0),0);
      return question('Code tracing','What does this JavaScript print?',sum,[sum-1,sum*b,sum+1],
        'let total = 0;\nfor (const n of ['+nums.join(', ')+']) {\n  if (n % '+b+' === 0) total += n / '+b+';\n}\nconsole.log(total);');
    }
    case 3: {
      const values=shuffle(Array.from({length:18},(_,i)=>i+1)).slice(0,4);
      const [x,y,z,w]=values;
      return question('Deduction','Each letter stands for a different number. What is B?',
        y,[x,z,w],'A + B = '+(x+y)+'\nB + C = '+(y+z)+'\nA + C = '+(x+z));
    }
    case 4: {
      const total=4*a+3*b+c;
      return question('Data reasoning','A queue starts with '+total+' tasks. Two teams finish '+a+
        ' tasks each, then '+b+' new tasks arrive. A third team finishes '+c+' tasks. How many remain?',
        total-2*a+b-c,[total-2*a-b-c,total-a+b-c,total-2*a+b,total-2*a-c]);
    }
    case 5: {
      const start=rand(1,6), skip=rand(1,b-1), n=rand(3,6);
      const end=start+n*b+skip;
      return question('Loop boundaries','How many times does the loop run?',n+1,[n,n+2,n-1],
        'for (let i = '+start+'; i < '+end+'; i += '+b+') {\n  process(i);\n}');
    }
    default: throw new Error('Invalid question');
  }
}

function reply(body,status=200) {
  return Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}

async function readAction(request) {
  if (request.headers.get('origin')!==new URL(request.url).origin ||
      request.headers.get('content-type')?.split(';')[0]!=='application/json' || !request.body) return null;
  const reader=request.body.getReader();
  const decoder=new TextDecoder();
  let size=0, text='';
  for (;;) {
    const {value,done}=await reader.read();
    if(done) break;
    if((size+=value.length)>512) { await reader.cancel(); return null; }
    text+=decoder.decode(value,{stream:true});
  }
  const msg=JSON.parse(text+decoder.decode());
  if(msg?.action==='start' && Object.keys(msg).length===1) return msg;
  if(msg?.action==='answer' && Object.keys(msg).length===3 && typeof msg.token==='string' &&
     Number.isInteger(msg.choice) && msg.choice>=0 && msg.choice<4) return msg;
  return null;
}

export async function ranked(request,db,visitor,{clock=Date.now,preview=false}={}) {
  if(!visitor) return reply({error:'Sign in to use ranked assessments.'},401);
  if(!['GET','POST'].includes(request.method)) return reply({error:'Unsupported method.'},405);
  let msg;
  if(request.method==='POST') {
    msg=await readAction(request).catch(()=>null);
    if(!msg) return reply({error:'Invalid assessment request.'},400);
  }
  const now=clock();
  const day=new Date(now+IST).toISOString().slice(0,10);
  const reset=(Math.floor((now+IST)/DAY)+1)*DAY-IST;
  const base={day,reset,preview,total:COUNT,duration:DURATION};
  const read=()=>db.prepare('SELECT deadline,step,correct,challenge,token FROM ranked_attempts WHERE day=? AND visitor=?').bind(day,visitor).first();
  let message='';
  if(msg?.action==='start' && now+DURATION<=reset) {
    await db.prepare('INSERT INTO ranked_attempts(day,visitor,deadline,challenge,token) VALUES(?,?,?,?,?) ON CONFLICT(day,visitor) DO NOTHING')
      .bind(day,visitor,now+DURATION,JSON.stringify(challenge(0)),crypto.randomUUID()).run();
  }
  let row=await read();
  if(msg?.action==='answer') {
    let accepted=false;
    if(row && row.step<COUNT && row.token===msg.token && row.deadline>clock()) {
      const point=Number(JSON.parse(row.challenge).answer===msg.choice);
      const more=row.step+1<COUNT;
      // Atomic compare-and-swap protects against replay and concurrent tabs.
      const result=await db.prepare('UPDATE ranked_attempts SET correct=correct+?, step=step+1, challenge=?, token=? WHERE day=? AND visitor=? AND token=? AND step=? AND deadline>?')
        .bind(point,more?JSON.stringify(challenge(row.step+1)):null,more?crypto.randomUUID():null,day,visitor,msg.token,row.step,clock()).run();
      accepted=result.meta.changes===1;
      row=await read();
    }
    if(!accepted) message='That answer was not recorded. The attempt changed or time ran out.';
  }
  const current=clock();
  const info={...base,now:current,message};
  if(!row) return reply({...info,state:current+DURATION>reset?'closed':'ready'});
  if(row.step===COUNT || row.deadline<=current) {
    const results=await db.prepare('SELECT COUNT(*) AS participants, COUNT(CASE WHEN correct>? THEN 1 END)+1 AS placement FROM ranked_attempts WHERE day=? AND (step=? OR deadline<=?)')
      .bind(row.correct,day,COUNT,current).first();
    return reply({...info,state:'finished',answered:row.step,correct:row.correct,expired:row.step<COUNT,...results});
  }
  const {skill,prompt,choices,code}=JSON.parse(row.challenge);
  return reply({...info,state:'active',step:row.step,deadline:row.deadline,token:row.token,question:{skill,prompt,choices,code}});
}
