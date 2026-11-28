import RAPIER from '@dimforge/rapier3d-compat/rapier.es.js';
export const STEP=1/120;
export const BOUNDARY=27;      // radial boundary in metres
export const PITCH=15.4;       // crease to crease distance the batters run
export const RUN_T=2.3;        // seconds to complete one run
export const MAX_RUNS=3;
const G=9.81;
// name, x, z. +Z is behind the batter, the striker faces -Z.
const HOMES=[['Mid-off',-8,-12],['Mid-on',8,-12],['Cover',-15,-5],['Midwicket',15,-6],['Long-off',-10,-22],['Long-on',11,-21]];
// How far each shot may spread sideways (radians per unit of aim + bias).
const SPREAD={'cover-drive':.9,'straight-drive':.83,pull:1.3,cut:1.3,sweep:1.25};

export async function createInnings(random=Math.random){
 await RAPIER.init();
 const world=new RAPIER.World({x:0,y:-G,z:0});world.timestep=STEP;
 world.createCollider(RAPIER.ColliderDesc.cuboid(60,.1,100).setTranslation(0,-.1,-20).setRestitution(.7));
 const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true));
 world.createCollider(RAPIER.ColliderDesc.ball(.09).setRestitution(.72).setFriction(.38),body);
 const fielders=HOMES.map(([role,x,z])=>({role,x,z,hx:x,hz:z,face:Math.PI,moving:false,cool:0,pose:'idle',diveT:0}));
 const state={fielders};
 const windupT=()=>opts.fast?.55:1;
 let age=0,grounded=false,lastVy=0,swung=false,bounced=false,lastDeliveryVy=0,plannedBounce=-8.6;
 let opts={autoRun:false,fast:false,pace:'mixed'};
 let turn=0,risen=false,runStart=0,holder=null,throwStart=0,throwDur=1,throwFrom=null,throwEndZ=-16;

 function ready(){
  Object.assign(state,{phase:'ready',cue:'',grade:'',timing:0,swing:0,swingType:'',windup:0,runup:0,bounceZ:null,shotQuality:null,
   committed:0,fielded:false,running:false,runDir:-1,runnerZ:0,nsZ:-PITCH,delivery:'',dismissal:'',signal:'',big:false,release:0});
  for(const f of fielders){f.x=f.hx;f.z=f.hz;f.face=Math.PI;f.moving=false;f.cool=0;f.pose='idle';f.diveT=0}
  holder=null;body.setEnabled(false);body.setTranslation({x:.27,y:1.5,z:-16.5},true)}
 function reset(){Object.assign(state,{runs:0,wickets:0,balls:0,history:[],target:25,matchResult:'',batRuns:0,fours:0,sixes:0,dots:0});ready()}

 // Every ball differs in line, length and pace; some are wides. The player's pace choice changes the pace range.
 function planDelivery(){
  const wide=random()<.08;
  const x=wide?(random()<.5?-1:1)*(1.05+random()*.45):(random()-.5)*.76;
  const pr=random();
  const pace=opts.pace==='fast'?{name:'Fast ball',v:12.6+random()}:opts.pace==='spin'?{name:'Spin',v:8.6+random()}:pr<.25?{name:'Slower ball',v:8.8+random()}:pr>.82?{name:'Fast ball',v:12.6+random()}:{name:'',v:10.4+random()*1.2};
  // Spin bends the ball sideways after the bounce; sign and strength are random.
  const turnDir=opts.pace==='spin'?(random()<.5?-1:1)*(.5+random()*.4):0;
  const l=random(),len=l<.1?{name:'Bouncer',z:-4.6-random()*.4}:l<.18?{name:'Yorker',z:-1.4-random()*.8}:l<.36?{name:'Full',z:-7.4+random()*.4}:l>.86?{name:'Short',z:-10.2+random()*.4}:{name:'',z:-9.2+random()*1.2};
  // Solve the release vertical speed so the first bounce lands exactly on len.z.
  const tb=(len.z+16)/pace.v,vy=(-1.99+.5*G*tb*tb)/tb;
  plannedBounce=len.z;
  return {x,vz:pace.v,vy,turn:turnDir,label:wide?'Wide ball':[pace.name,len.name].filter(Boolean).join(' · ')||''}}

 function bowl(){if(state.phase!=='ready')return;age=0;swung=false;state.phase='windup';state.cue='';state.bounceCount=0}

 function finish(runs,dismissal=''){
  const out=!!dismissal;state.runs+=runs;state.batRuns+=runs;state.wickets+=Number(out);state.balls++;if(!out){if(runs===0)state.dots++;if(runs===4)state.fours++;if(runs===6)state.sixes++}state.history.push(out?'W':String(runs));state.dismissal=dismissal;
  state.cue=dismissal==='Bowled'?'Bowled!':dismissal==='Caught'?'Caught!':dismissal==='Run out'?'Run out!'+(runs?' '+runs+' completed':''):runs===6?'Six! Over the boundary':runs===4?'Four! To the boundary':runs===0?'Dot ball':runs+' run'+(runs===1?'':'s');
  state.phase='result';state.running=false;age=0;state.signal=out?'out':runs===6?'six':'';state.big=out||runs===6;for(const f of fielders)f.pose='idle'}
 function finishWide(){state.runs+=1;state.cue='Wide ball! +1 run';state.phase='result';age=0}

 function swing(type='drive',aim=0){if(state.phase!=='delivery'||swung)return;swung=true;state.swing=1;state.swingType=type;const p=body.translation(),remaining=-p.z/body.linvel().z;
  const error=Math.abs(remaining);state.grade=remaining<.085&&remaining>-.025?'Perfect':remaining>0?'Early':'Late';
  if(error>.235){state.grade=remaining>0?'Too early':'Too late';state.cue='Missed swing';return}
  let quality=1-error/.27;const loft=type==='loft',block=type==='block';
  const shot=loft?'straight-drive':type;
  const profile={
   'cover-drive':{bias:-.25,lift:1.15,power:1.04,label:'Cover drive'},
   'straight-drive':{bias:0,lift:1.05,power:1.08,label:'Straight drive'},
   pull:{bias:.32,lift:2.0,power:1.02,label:'Pull shot'},
   cut:{bias:.58,lift:1.45,power:.96,label:'Cut shot'},
   sweep:{bias:-.45,lift:.48,power:.88,label:'Sweep shot'}
  }[shot]??{bias:0,lift:1.05,power:1,label:'Drive'};
  // Distance of the first bounce from the batter: small is full, large is short.
  const pitched=Math.abs(state.bounceZ??plannedBounce);
  const goodLength=(shot==='cover-drive'||shot==='straight-drive')?pitched<=9.2:shot==='pull'||shot==='cut'?pitched>=6:true;
  const goodHeight=shot==='sweep'?p.y<.92:shot==='pull'?p.y>.72&&p.y<1.65:p.y<1.8;
  const yorker=pitched<4;
  if(yorker&&!block)quality*=.5;
  if(!loft&&(!goodLength||!goodHeight))quality*=.62;
  else if(loft&&!goodHeight)quality*=.62;
  state.shotQuality=quality;
  const velocity=block?3:(9+quality*11)*(loft?1:profile.power),angle=Math.max(-1,Math.min(1,aim+profile.bias))*(loft?.83:SPREAD[shot]??.83);
  body.setLinvel({x:Math.sin(angle)*velocity,y:block?.8:loft?5+quality*6.4:profile.lift+quality*2,z:-Math.cos(angle)*velocity},true);
  body.setAngvel({x:-12,y:aim*5,z:0},true);state.phase='hit';
  state.cue=block?'Defensive block':(!loft&&(!goodLength||!goodHeight))?'Mistimed '+profile.label.toLowerCase():loft?'Lofted shot':profile.label;
  age=0;grounded=false;lastVy=1;state.committed=0;state.fielded=false;runStart=0;holder=null;
  if(opts.autoRun&&!loft&&!block&&state.shotQuality>.55)run(true)}

 // Player decision: commit to one more run. Each run takes RUN_T seconds and can end in a run out.
 function run(silent=false){if(state.phase!=='hit'||state.committed>=MAX_RUNS)return false;
  if(!state.committed)runStart=age+.2;state.committed++;if(!silent)state.cue=state.fielded?'Running! '+state.committed+' — beat the throw':'Running '+state.committed;return true}

 function runnerAt(t){
  if(!state.committed)return {z:0,moving:false,dir:-1};
  const e=t-runStart;if(e<=0)return {z:0,moving:false,dir:-1};
  const k=Math.floor(e/RUN_T);
  if(k>=state.committed)return {z:state.committed%2?-PITCH:0,moving:false,dir:state.committed%2?1:-1};
  const f=(e-k*RUN_T)/RUN_T,s=f*f*(3-2*f),from=k%2?-PITCH:0,to=k%2?0:-PITCH;
  return {z:from+(to-from)*s,moving:true,dir:k%2?1:-1}}

 function moveFielders(p,v){
  const h=Math.max(0,p.y-.09),t=p.y>.2?Math.min(2.5,(v.y+Math.sqrt(v.y*v.y+2*G*h))/G):.45;
  const tx=p.x+v.x*t,tz=p.z+v.z*t,r=Math.hypot(tx,tz),k=r>BOUNDARY-1?(BOUNDARY-1)/r:1;
  const target={x:tx*k,z:tz*k};
  const order=[...fielders].sort((a,b)=>Math.hypot(a.x-target.x,a.z-target.z)-Math.hypot(b.x-target.x,b.z-target.z));
  order.forEach((f,i)=>{f.moving=false;if(f.cool>0)f.cool-=STEP;
   // The two nearest fielders go for the ball; the others shift toward the ball's side to cover gaps.
   const chase=i<=1,gx=chase?target.x:f.hx+(target.x-f.hx)*.35,gz=chase?target.z:f.hz+(target.z-f.hz)*.35,sp=(chase?6.3:3.2)*STEP;
   const dx=gx-f.x,dz=gz-f.z,d=Math.hypot(dx,dz);if(d<.15)return;
   const s=Math.min(d,sp);f.x+=dx/d*s;f.z+=dz/d*s;f.face=Math.atan2(-dx,-dz);f.moving=true})}

 function pickup(f){
  state.fielded=true;holder=f;f.moving=false;for(const o of fielders)o.pose='idle';f.pose='throw';body.setLinvel({x:0,y:0,z:0},true);body.setEnabled(false);
  // The throw goes to the end of the first run that is still unfinished.
  let j=state.committed+1;for(let i=1;i<=state.committed;i++)if(runStart+i*RUN_T>age){j=i;break}
  throwEndZ=j%2?-16:0;throwFrom={x:f.x,z:f.z};throwStart=age+.3;throwDur=Math.max(.3,Math.hypot(f.x,f.z-throwEndZ)/16);
  state.cue=''}

 function resolveThrow(){
  const T=throwStart+throwDur;let done=0,out=false;
  for(let j=1;j<=state.committed;j++){const C=runStart+j*RUN_T;if(C<=T)done++;else{if(C-RUN_T<T)out=true;break}}
  finish(done,out?'Run out':'')}

 function step(){state.swing=Math.max(0,state.swing-STEP*2.9);if(state.phase==='ready'||state.phase==='over')return;
  age+=STEP;
  if(state.phase==='result'){if(age>(opts.fast?.4:1.15)+(state.big?1.8:0)){if(state.runs>=state.target){state.phase='over';state.matchResult='WIN';state.cue='You chased the target!'}else if(state.balls>=30||state.wickets>=3){state.phase='over';state.matchResult='LOSS';state.cue='Target missed — innings over'}else{ready();bowl()}}return}
  if(state.phase==='windup'){state.windup=Math.min(1,age/windupT());state.runup=state.windup;
   body.setTranslation({x:.27,y:1.5,z:-16.5-(1-state.runup)*4},true);
   if(age<windupT())return;
   const d=planDelivery();turn=d.turn;risen=false;state.windup=0;bounced=false;lastDeliveryVy=d.vy;state.delivery=d.label;
   body.setEnabled(true);body.setTranslation({x:d.x,y:2.08,z:-16},true);body.setLinvel({x:0,y:d.vy,z:d.vz},true);body.setAngvel({x:0,y:0,z:0},true);
   state.phase='delivery';state.cue=d.label;age=0}
  world.step();const p=body.translation(),v=body.linvel();
  if(state.phase==='delivery'){
   if(!bounced&&lastDeliveryVy<0&&v.y>0){bounced=true;state.bounceCount=1;state.bounceZ=p.z}
   // The ball may bounce only once. After the pitch it may rise and fall, but a second landing is absorbed so it skids to the stumps.
   if(bounced){if(p.y>.18)risen=true;else if(risen&&p.y<.12){risen=false;body.setLinvel({x:v.x,y:0,z:v.z},true)}}
   lastDeliveryVy=v.y;state.timing=Math.max(0,Math.min(1,(.84-(-p.z/v.z)*.94)));state.release=Math.min(1,age/.25);if(bounced&&turn)body.setLinvel({x:v.x+turn*STEP,y:v.y,z:v.z},true);
   if(p.z>=.59){if(Math.abs(p.x)>.95)finishWide();else finish(0,Math.abs(p.x)<.26&&p.y<.89?'Bowled':'')}}
  else if(state.phase==='hit'){
   if(v.y>0&&lastVy<0)grounded=true;lastVy=v.y;
   const r=runnerAt(age);state.runnerZ=r.z;state.nsZ=-PITCH-r.z;state.running=r.moving;state.runDir=r.dir;
   if(!state.fielded){
    const distance=Math.hypot(p.x,p.z);
    if(distance>=BOUNDARY){finish(grounded?4:6);return}
    moveFielders(p,v);
    for(const f of fielders){f.diveT=Math.max(0,f.diveT-STEP);f.pose=f.diveT>0?'dive':f.moving?'run':(p.y<.5&&Math.hypot(f.x-p.x,f.z-p.z)<2.2)?'crouch':'idle'}
    if(!grounded&&age>.2&&p.y>.25&&p.y<2.3)for(const f of fielders){
     if(f.cool>0||Math.hypot(f.x-p.x,f.z-p.z)>.95)continue;
     if(p.y>1.1&&f.moving)f.diveT=.45;
     if(random()<.8){body.setEnabled(false);body.setTranslation({x:f.x,y:1.6,z:f.z},true);state.fielded=true;finish(0,'Caught');return}
     f.cool=1.5;state.cue='Dropped catch!'}
    if(p.y<.95)for(const f of fielders){if(Math.hypot(f.x-p.x,f.z-p.z)<.75&&(grounded||p.y<.35)){pickup(f);break}}
    if(!state.fielded&&age>9){const near=[...fielders].sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];pickup(near)}}
   else{
    const u=(age-throwStart)/throwDur,f=holder;
    if(u<0)body.setTranslation({x:f.x,y:1.2,z:f.z},true);
    else{const c=Math.min(1,u);body.setTranslation({x:throwFrom.x*(1-c),y:1.2+Math.sin(Math.PI*c)*Math.min(2,throwDur*3),z:throwFrom.z+(throwEndZ-throwFrom.z)*c},true)}
    if(u>=1)resolveThrow()}}}
 reset();return {state,step,swing,bowl,run,reset,setOptions:o=>Object.assign(opts,o),position:()=>body.translation(),dispose:()=>world.free()}
}
