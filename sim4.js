const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8');
const C=eval(html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0]+';CORE');
if(process.argv[3])eval(process.argv[3]);
const fmt=t=>`${Math.floor(t/60)}m${String(Math.round(t%60)).padStart(2,'0')}s`;
const CPS=3,READ=8,SNAP={};
// a learner that only uses what it has seen: max-margin fit over revealed points, imperfect by 30% of the margin
function fit(s){const D=C.DATA[s.ds],P=D.filter((p,i)=>C.known(s,i));if(!P.some(p=>p.t>0)||!P.some(p=>p.t<0))return null;
 const b=C.best(P);if(b.m<=0)return null;return[b.w[0],b.w[1],b.w[2]+0.3*b.m]}
function nearestUnknown(s){const D=C.DATA[s.ds],n=Math.hypot(s.w[0],s.w[1])||1;let bi=-1,bd=0.2;
 D.forEach((p,i)=>{if(C.known(s,i))return;const d=Math.abs(s.w[0]*p.x+s.w[1]*p.y+s.w[2])/n;if(d<bd){bd=d;bi=i}});return bi}
function run(s,label){
 const rnd=C.rng(4242),dt=0.1,marks={},probes={};let ca=0,since=0,cur=null,fitT=0,probeT=0;
 for(let step=0;step<60*600;step++){
  if(s.ds!==cur){cur=s.ds;since=0}since+=dt;
  ca+=CPS*dt;const k=Math.floor(ca);ca-=k;
  for(let j=0;j<k;j++){if(s.scene)break;C.fire(s,1,rnd,true);if(C.checkSolve(s))marks['solve_'+s.ds]=s.t}
  if(C.rule(s)===0&&!s.solved[s.ds]&&since>READ){fitT+=dt;probeT+=dt;
   if(fitT>=1.5){fitT=0;const w=fit(s);if(w)s.w=w}
   if(C.hiddenMode(s)&&probeT>=0.6&&s.signal>8*C.probeCost(s)){probeT=0;const i=nearestUnknown(s);if(i>=0&&C.probe(s,i))probes[s.ds]=(probes[s.ds]||0)+1}}
  else if(C.rule(s)===0&&s.solved[s.ds]&&C.BEST[s.ds])s.w=(()=>{const b=C.BEST[s.ds];return[b.w[0],b.w[1],b.w[2]+0.3*b.m]})();
  const ds0=s.ds,ev=C.tick(s,dt,rnd);
  if(ev.includes('solved'))marks['solve_'+ds0]=s.t;
  if(ev.includes('wall'))marks.wall=s.t;
  const av=C.avail(s);const unsolved=av.find(d=>C.DS[d].need&&!s.solved[d]);
  if(C.rule(s)===0){if(unsolved)C.choose(s,unsolved);else{const b=av.filter(d=>d!=='drift').pop();if(b&&b!==s.ds)C.choose(s,b)}}
  else{const pick=s.has.noisy?'noisy':av.filter(d=>C.LADDER.includes(d)).pop();if(pick!==s.ds)C.choose(s,pick)}
  const vis=C.UP.filter(u=>C.visible(s,u)&&!(u.id==='xor'&&s.t-marks.noisy<240)),once=vis.filter(u=>u.once).sort((a,b)=>a.base-b.base)[0];
  for(let g=0;g<50;g++){if(once&&s.signal>=C.cost(s,once)){C.buy(s,once.id);marks[once.id]=s.t;SNAP[once.id]=SNAP[once.id]||{cell:s.lv.cell,gain:s.lv.gain,patch:s.lv.patch};break}
   const rep=vis.filter(u=>!u.once).sort((a,b)=>C.cost(s,a)-C.cost(s,b))[0];if(!rep)break;const c=C.cost(s,rep);
   if(s.signal>=c&&(!once||c<0.35*C.cost(s,once)))C.buy(s,rep.id);else break}
  if(s.winter&&!marks.wall)marks.wall=s.t;if(s.winter&&s.t-marks.wall>=180){marks.reset=s.t;break}
 }
 console.log(label);const ent=Object.entries(marks).sort((a,b)=>a[1]-b[1]);
 console.log('  '+ent.map(([k,v])=>`${k} ${fmt(v)}`).join(' | '));
 console.log('  probes',JSON.stringify(probes));
 console.log(`  cells ${s.lv.cell} gain ${s.lv.gain} patch ${s.lv.patch} life ${s.life.toExponential(2)} insight +${C.insightGain(s)}${s.winter?'':' (no winter in 60 min)'}`);
 return s}
const r1=run(C.fresh(),'Run 1');
if(process.argv.includes('--snap'))console.log('SNAP',JSON.stringify(SNAP));
if(r1.winter&&!process.argv.includes('--one')){const r2=run(C.winter(r1),'Run 2 (hold)');if(r2.winter)console.log('insight after run 2',C.winter(r2).insight)}
