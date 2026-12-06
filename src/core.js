/* Gradient game core: every rule of the game, with no DOM access.
   Imported by the page (src/main.js) and by Node (tools/, test/), so the pacing bot and
   the unit tests run exactly the rules the player plays. Keep it pure: no window, document
   or timers here. */
const rng=seed=>{let s=seed%2147483647;if(s<=0)s+=2147483646;return()=>(s=s*16807%2147483647)/2147483647};
const gauss=r=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())};
/* need = correct samples in a row that prove a problem solved */
const DS={
 and:{name:'AND',val:1,need:10,brief:'AND gate: only the top-right corner is red. McCulloch and Pitts showed one threshold unit can compute it.'},
 or:{name:'OR',val:1.3,need:20,hidden:1,brief:'OR gate: every corner except the bottom-left is red.'},
 nand:{name:'NAND',val:1.7,need:30,hidden:1,brief:'NAND is AND with the answer inverted. Find the AND line, then Flip sides.'},
 cloud:{name:'Cloud',val:2.2,need:50,hidden:1,brief:'140 samples, labels hidden. Fire or probe until you can see where the classes split. One wrong point breaks the streak.'},
 gap:{name:'Narrow gap',val:2.8,need:80,hidden:1,brief:'Labels hidden, and the gap between the classes is barely wider than the line. Probe the points nearest your line: that is where you are least sure.'},
 drift:{name:'Drift',val:3.5,need:25,hidden:1,brief:'The true boundary keeps turning, so what you learn goes stale: revealed labels fade after 15 s. Keep sampling and keep the line on it.'},
 noisy:{name:'Noisy blobs',val:12,brief:'Overlapping clusters. No line gets them all, so the perceptron never settles.'},
 xor:{name:'XOR',val:40,brief:'Matching corners are red, opposite corners blue. No straight line can beat 75%.'}
};
const LADDER=['and','or','nand','cloud','gap','drift'];
function corners(r,lab){const P=[];for(let q=0;q<4;q++){const sx=q&1?1:-1,sy=q&2?1:-1;for(let i=0;i<10;i++)P.push({x:sx*0.55+(r()-0.5)*0.26,y:sy*0.55+(r()-0.5)*0.26,t:lab(sx,sy)})}return P}
function makeData(id){
 const r=rng({and:5,or:7,nand:5,cloud:11,gap:17,drift:29,noisy:23,xor:37}[id]),P=[];
 if(id==='and')return corners(r,(a,b)=>a>0&&b>0?1:-1);
 if(id==='or')return corners(r,(a,b)=>a>0||b>0?1:-1);
 if(id==='nand')return corners(r,(a,b)=>a>0&&b>0?-1:1);
 while(P.length<140){let x=r()*2-1,y=r()*2-1,t=1;
  if(id==='cloud'){const m=0.8*x-y+0.15;if(Math.abs(m)<0.1)continue;t=m>0?1:-1}
  else if(id==='gap'){const m=(-0.45*x+y-0.18)/1.097;if(Math.abs(m)<0.045||(Math.abs(m)>0.35&&r()<0.6))continue;t=m>0?-1:1}
  else if(id==='noisy'){t=P.length%2?1:-1;x=t*0.36+gauss(r)*0.3;y=-t*0.3+gauss(r)*0.3}
  else if(id==='xor'){const q=P.length%4,sx=q&1?1:-1,sy=q&2?1:-1;x=sx*0.5+gauss(r)*0.17;y=sy*0.5+gauss(r)*0.17;t=sx*sy}
  if(Math.abs(x)>0.97||Math.abs(y)>0.97)continue;P.push({x,y,t})}
 return P}
const DATA=Object.fromEntries(Object.keys(DS).map(k=>[k,makeData(k)]));
/* best achievable margin for each separable problem: the max-margin line, found by sweeping angles */
function best(P){let bm=-1,bw=null;for(let i=0;i<720;i++){const a=i*Math.PI/360,c=Math.cos(a),s=Math.sin(a);let lo=Infinity,hi=-Infinity;
 for(const p of P){const v=c*p.x+s*p.y;if(p.t>0)lo=Math.min(lo,v);else hi=Math.max(hi,v)}const m=(lo-hi)/2;if(m>bm){bm=m;bw=[c,s,-(lo+hi)/2]}}return{m:bm,w:bw}}
const BEST={};['and','or','nand','cloud','gap'].forEach(k=>BEST[k]=best(DATA[k]));
const driftW=s=>{const a=0.4+s.t*2*Math.PI/240;return[Math.cos(a),Math.sin(a),0]};
function sync(s){if(s.ds!=='drift')return;const w=driftW(s);for(const p of DATA.drift)p.t=w[0]*p.x+w[1]*p.y>=0?1:-1}
const prob=(k,base,prev)=>({id:'p_'+k,ds:k,name:'Problem: '+DS[k].name,desc:`A new dataset that pays ×${DS[k].val}.`,base,once:1,req:s=>s.solved[prev]});
const UP=[
 {id:'cell',name:'Photocell',desc:'Fires one sample per second.',base:12,rate:1.2},
 {id:'gain',name:'Amplifier',desc:'×1.25 signal per sample, gains and losses alike.',base:60,rate:4},
 prob('or',100,'and'),prob('nand',500,'or'),prob('cloud',2000,'nand'),prob('gap',7000,'cloud'),prob('drift',2e4,'gap'),
 {id:'hebb',name:'Hebbian rule (1949)',desc:'Moves the weights after every sample. You never have to chase the line again.',base:5e4,once:1,req:s=>s.solved.drift},
 {id:'ptron',name:'Perceptron rule (1958)',desc:'Learns only from its mistakes. Starts Act 1.',base:6e4,once:1,req:s=>s.has.hebb},
 {id:'patch',name:'Patch panel',desc:'Photocells fire ×1.6 faster.',base:3e4,rate:4,req:s=>s.has.ptron},
 {id:'noisy',name:'Dataset: Noisy blobs',desc:'Pays ×12 per correct answer. Mistakes cost 1.5× that.',ds:'noisy',base:1.2e5,once:1,req:s=>s.has.ptron},
 {id:'xor',name:'The Navy demonstration',desc:'Free. Rosenblatt has promised the Navy his machine can learn XOR. A scene: you can only watch.',ds:'xor',base:0,once:1,req:s=>s.has.noisy}
];
const PERK=[
 {id:'phebb',name:'Hebb remembered',desc:'Start each run with the Hebbian rule.',cost:1},
 {id:'pcells',name:'Spare photocells',desc:'Start each run with 25 photocells.',cost:2},
 {id:'pptron',name:'Rosenblatt remembered',desc:'Start each run with the perceptron rule.',cost:3,req:s=>s.perk.phebb},
 {id:'hidden',name:'Hidden layer',desc:'A second layer of units. Solves XOR.',cost:15}
];
const K={FADE:15,PROBE:4,SCENE:40,INS_DIV:7e4,INS_BONUS:0.1,PROOF:1.1,LOSS:1.5,MARGIN:0.4,GAIN:1.25,PATCH:1.6};K.EVEN=K.LOSS/(1+K.LOSS);
const fresh=()=>({v:5,seen:{},signal:0,life:0,total:0,insight:0,perk:{},run:1,lv:{cell:0,gain:0,patch:0},has:{},solved:{},streak:0,w:[1,0.3,0],ds:'and',scene:null,winter:false,t:0,carry:0,last:0,ended:false,log:[]});
function startRun(s){const k=fresh();Object.assign(k,{total:s.total,insight:s.insight,perk:s.perk,run:s.run+1,ended:s.ended,solved:s.solved});
 if(k.perk.phebb)k.has.hebb=true;if(k.perk.pptron)k.has.ptron=true;if(k.perk.pcells)k.lv.cell=25;return k}
const rule=s=>s.has.ptron?2:s.has.hebb?1:0;
const act=s=>s.has.ptron?1:0;
const avail=s=>LADDER.filter(k=>k==='and'||s.has['p_'+k]).concat(['noisy','xor'].filter(d=>s.has[d]));
const cost=(s,u)=>u.once?u.base:u.base*u.rate**s.lv[u.id];
const owned=(s,u)=>u.once?!!s.has[u.id]:false;
const visible=(s,u)=>!owned(s,u)&&(!u.req||u.req(s));
const out=(w,p)=>w[0]*p.x+w[1]*p.y+w[2]>=0?1:-1;
function accuracy(s){sync(s);const D=DATA[s.ds];let c=0;for(const p of D)if(out(s.w,p)===p.t)c++;return c/D.length}
function margin(s){const b=BEST[s.ds];if(!b)return null;const n=Math.hypot(s.w[0],s.w[1])||1;let m=Infinity;
 for(const p of DATA[s.ds]){const v=(s.w[0]*p.x+s.w[1]*p.y+s.w[2])*p.t/n;if(v<0)return{ratio:0,mult:1};m=Math.min(m,v)}const ratio=Math.min(1,m/b.m);return{ratio,mult:1+K.MARGIN*ratio}}
const proofs=s=>LADDER.filter(k=>s.solved[k]).length;
const value=s=>{const g=margin(s);return DS[s.ds].val*K.GAIN**s.lv.gain*K.PROOF**proofs(s)*(g?g.mult:1)*(1+K.INS_BONUS*s.insight)};
const rate=s=>s.lv.cell*K.PATCH**s.lv.patch;
function learn(s,p){const r=rule(s),w=s.w;
 if(r===1){const k=0.012;w[0]=w[0]*(1-k)+k*p.t*p.x;w[1]=w[1]*(1-k)+k*p.t*p.y;w[2]=w[2]*(1-k)+k*p.t*0.5}
 else if(r===2&&out(w,p)!==p.t){const e=0.06;w[0]+=e*p.t*p.x;w[1]+=e*p.t*p.y;w[2]+=e*p.t}}
/* scoring: a correct answer earns the sample's value, a mistake costs 1.5 times as much, so 60% accuracy is break-even.
   Every sample also extends or breaks the streak that proves a problem solved. */
/* hidden labels: while you are the learning rule on an unsolved problem, you only see labels of samples that were fired or probed */
const hiddenMode=s=>!!DS[s.ds].hidden&&rule(s)===0&&!s.solved[s.ds];
function reveal(s,i){(s.seen[s.ds]||(s.seen[s.ds]={}))[i]=s.t}
function known(s,i){if(!hiddenMode(s))return true;const t=s.seen[s.ds]&&s.seen[s.ds][i];if(t===undefined)return false;return s.ds!=='drift'||s.t-t<K.FADE}
const probeCost=s=>Math.ceil(K.PROBE*DS[s.ds].val);
function probe(s,i){if(!hiddenMode(s)||known(s,i)||s.scene)return false;const c=probeCost(s);if(s.signal<c)return false;s.signal-=c;reveal(s,i);return true}
function revealed(s){sync(s);const D=DATA[s.ds];let n=0,c=0;D.forEach((p,i)=>{if(known(s,i)){n++;if(out(s.w,p)===p.t)c++}});return{n,acc:n?c/n:0}}
/* photocells fire blind: only your own Fire (manual) reveals a label or counts toward the streak */
function fire(s,n,rnd,manual){if(n<=0)return 0;sync(s);const D=DATA[s.ds],m=Math.min(n,400),v=value(s),hid=manual&&hiddenMode(s);let c=0,idx=-1;
 for(let i=0;i<m;i++){idx=Math.floor(rnd()*D.length);const p=D[idx];if(hid)reveal(s,idx);const ok=out(s.w,p)===p.t;if(ok)c++;if(manual)s.streak=ok?s.streak+1:0;learn(s,p)}
 /* Insight counts the net change in signal from firing, so losses cancel lucky streaks and idling at zero earns nothing */
 const g=(c-K.LOSS*(m-c))*(n/m)*v,b=s.signal;s.signal=Math.max(0,b+g);const d=s.signal-b;s.life+=d;if(d>0)s.total+=d;s.last=idx;return g}
function checkSolve(s){const d=DS[s.ds];if(!d.need||s.solved[s.ds]||s.streak<d.need)return false;s.solved[s.ds]=true;s.streak=0;return true}
function choose(s,ds){if(s.scene||ds===s.ds||!avail(s).includes(ds))return;s.ds=ds;s.streak=0}
function buy(s,id){const u=UP.find(x=>x.id===id);if(s.scene||!u||!visible(s,u))return false;const c=cost(s,u);if(s.signal<c)return false;
 s.signal-=c;if(u.once){s.has[id]=true;if(u.ds)choose(s,u.ds);if(id==='xor')s.scene={t:0,start:s.signal,beat:0}}else s.lv[id]++;return true}
function buyPerk(s,id){const p=PERK.find(x=>x.id===id);if(!p||s.perk[id]||(p.req&&!p.req(s))||s.insight<p.cost)return false;
 s.insight-=p.cost;s.perk[id]=true;if(id==='phebb')s.has.hebb=true;if(id==='pptron')s.has.ptron=true;if(id==='pcells')s.lv.cell=Math.max(s.lv.cell,25);return true}
const insightGain=s=>Math.floor(Math.sqrt(Math.max(0,s.life)/K.INS_DIV));
function tick(s,dt,rnd){const ev=[];s.t+=dt;s.carry+=rate(s)*dt;const n=Math.floor(s.carry);s.carry-=n;fire(s,n,rnd);
 if(checkSolve(s))ev.push('solved');
 /* the Navy demonstration: signal falls on a fixed 40 s schedule (photocell losses can only make it fall faster), with story beats along the way */
 const sc=s.scene;if(sc){sc.t+=dt;s.signal=Math.min(s.signal,sc.start*Math.max(0,1-sc.t/K.SCENE));
  while(sc.beat<3&&sc.t>=(sc.beat+1)*K.SCENE/4){sc.beat++;ev.push('beat'+sc.beat)}
  if(sc.t>=K.SCENE){s.signal=0;s.scene=null;s.winter=true;ev.push('wall')}}
 return ev}
function winter(s){if(!s.winter)return null;return startRun({...s,insight:s.insight+insightGain(s)})}
function offline(s,sec){if(s.scene)return 0;const a=accuracy(s),g=rate(s)*(a-K.LOSS*(1-a))*value(s)*sec;if(g<=0)return 0;s.signal+=g;s.life+=g;s.total+=g;return g}
export{best,hiddenMode,known,reveal,probe,probeCost,revealed,DS,DATA,LADDER,BEST,UP,PERK,K,fresh,startRun,rule,act,avail,cost,owned,visible,value,rate,out,accuracy,margin,proofs,learn,fire,checkSolve,choose,buy,buyPerk,insightGain,tick,winter,offline,rng,driftW,sync};
