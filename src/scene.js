import {createOcean} from './ocean.js';
import {softwareRenderer} from './software.js';
import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';

// Soft glow on the sun, sparks and ball. WebGL only. Set to false if colours look washed out on a device.
const BLOOM=true;

export function createScene(canvas){
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.05,240);
 const replayCam=new T.PerspectiveCamera(40,1,.05,240);replayCam.position.set(-7.5,2.8,-3);replayCam.lookAt(0,1.1,-9);
 const gpu=canvas.getContext("webgl2",{antialias:true,alpha:true});const renderer=gpu?new T.WebGLRenderer({canvas,context:gpu,antialias:true,alpha:true}):softwareRenderer(canvas);
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 scene.add(new T.HemisphereLight(0xffefcf,0xd6a88d,2));
 const sun=new T.DirectionalLight(0xffdea3,2.8);sun.position.set(-16,17,-21);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-19,right:19,top:24,bottom:-24,far:80});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.025;scene.add(sun);
 const mats=new Map();
 function part(geo,c,x,y,z,parent=scene){
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.84,flatShading:true}));
 const mesh=new T.Mesh(geo,mats.get(c));mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
 return mesh}
 const box=(x,y,z,w,h,d,c,p)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,p);
 const rod=(a,b,r,c,p=scene,r2=r)=>{const v=new T.Vector3(...a),u=new T.Vector3(...b),delta=u.clone().sub(v);const m=part(new T.CylinderGeometry(r2,r,delta.length(),8),c,...v.addScaledVector(delta,.5).toArray(),p);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m};
 const oval=(x,y,z,a,b,d,c,p)=>{const m=part(new T.IcosahedronGeometry(1,1),c,x,y,z,p);m.scale.set(a,b,d);return m};
 for(const z of [0,-16]){box(0,.004,z,3.3,.012,.065,0xf6e8cd);for(const x of [-1.12,1.12])box(x,.006,z+.28,.055,.012,1,0xf6e8cd);
 for(const x of [-.16,0,.16])rod([x,0,z+.63],[x,.77,z+.63],.037,0xcb9554);box(0,.79,z+.63,.43,.045,.065,0xf0c48a)}

 // Profile rings give the shirt a waist, a folded hem and sloping shoulders.
 function garment(profile, color, x, y, z, depth, parent){
  const mesh=part(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),16),color,x,y,z,parent);
  mesh.scale.z=depth;return mesh;
 }
 if(gpu){
  const receiver=new T.Mesh(new T.PlaneGeometry(100,120),new T.ShadowMaterial({opacity:.34}));
  receiver.rotation.x=-Math.PI/2;receiver.position.y=-.009;receiver.receiveShadow=true;scene.add(receiver);
 }
 function person(x,z,shirt,batter,scale=[1,1]){const root=new T.Group();scene.add(root);root.position.set(x,0,z);root.scale.set(scale[0],scale[1],scale[0]);const skin=0x92583d,legs=[];
 for(const side of [-1,1]){
  const leg=new T.Group();leg.position.set(side*.14,.84,0);root.add(leg);legs.push(leg);
  garment([[.12,0],[.13,.035],[.14,.22],[.12,.34]],0x283c4a,0,-.34,0,.96,leg);
  rod([0,-.29,0],[side*.025,-.66,.03*side],.074,skin,leg);
  oval(side*.025,-.69,.03*side-.07,.105,.062,.18,0x604337,leg);
 }
 garment([[.238,0],[.248,.035],[.222,.13],[.25,.35],[.286,.49],[.21,.55],[.105,.59]],shirt,0,.85,0,.72,root);
 garment([[.10,0],[.111,.056],[.077,.079]],0x175450,0,1.42,0,.88,root);
 rod([0,1.45,0],[0,1.6,0],.082,skin,root);
 for(const side of [-1,1])oval(side*.174,1.7,0,.041,.069,.044,skin,root);oval(0,1.72,0,.185,.23,.18,skin,root);oval(0,1.86,.015,.192,.13,.188,0x302c26,root);
 for(let j=0;j<9;j++){const a=j*.698;oval(.126*Math.cos(a),1.825+.018*Math.sin(a*2),.125*Math.sin(a),.085,.074,.078,0x2b211d,root)}
 const arms=new T.Group();root.add(arms);arms.position.set(.08,1.41,0);for(let s of [-1,1]){const a=[s*.22-.08,-.02,0],b=[s*.25,-.26,-.085],d=[batter?.28:s*.22,-.43,-.17];rod(a,b,.102,shirt,arms,.084);rod(b,d,.073,skin,arms,.052);oval(...d,.064,.067,.054,skin,arms)}
 if(batter){rod([.28,-.43,-.17],[.49,-.6,-.17],.044,0x394d47,arms);const blade=box(.72,-.83,-.17,.17,.68,.075,0xe8bb79,arms);blade.rotation.z=.75}return {root,arms,legs}}

 // Cheap spectator: torso box, head, legs and arms only, so the crowd adds few draw calls.
 function figure(x,z,shirt,facing){const root=new T.Group();scene.add(root);root.position.set(x,0,z);root.rotation.y=facing;root.scale.setScalar(.8);
  box(0,.42,0,.3,.84,.2,0x3a3a44,root);box(0,.95,0,.44,.6,.26,shirt,root);oval(0,1.35,0,.13,.15,.13,0x92583d,root);
  const arms=new T.Group();arms.position.set(0,1.2,0);root.add(arms);for(const s of [-1,1])rod([s*.24,0,0],[s*.3,-.5,0],.05,shirt,arms);
  return {root,arms}}

 const bat=person(-.54,.03,0x237e79,true),bowler=person(.27,-20.5,0xc56c39,false);bowler.root.rotation.y=Math.PI;
 const nonStriker=person(-1.05,-15.4,0x237e79,false);nonStriker.root.rotation.y=Math.PI;
 // Umpire stands behind the bowler's end and faces the batter.
 const umpire=person(1.6,-19.2,0x2a2a2a,false);
 const kit=[0x3d6fb5,0xb53d5a,0x8d6bb8,0xd4a72c,0x4d9a5c,0xcf6f2f];
 // Fielders differ in build, so the field does not look like copies of one figure.
 const builds=[[1,1],[.96,1.04],[1.03,.98],[.98,1.02],[1.02,1.06],[.94,.97]];
 const fielderViews=Array.from({length:6},(_,i)=>{const f=person(0,-12,kit[i],false,builds[i]);f.root.rotation.y=Math.PI;return f});
 // Crowd on both sides of the road, facing the pitch.
 const crowd=[[-3.1,-7.5,0x8a3b2e],[-3.6,-10.5,0x2b6f8c],[-4.0,-13.5,0xc9a23a],[-2.7,-12.5,0x5b8f3c],[3.0,-7,0x7a4a9c],[3.5,-10.2,0xd06f36],[4.1,-13.2,0x2d7d6e],[2.7,-11.6,0xb84a6a]];
 const spectators=crowd.map(([x,z,c])=>figure(x,z,c,x<0?-Math.PI/2:Math.PI/2));
 // Background life passing behind the pitch: a tuk-tuk, a dog and a cyclist.
 const passers=[];
 function passer(group,z,speed,offset){group.rotation.y=speed>0?-Math.PI/2:Math.PI/2;scene.add(group);passers.push({g:group,z,speed,offset})}
 {const g=new T.Group();box(0,.5,0,1.1,.5,1.5,0xd8402e,g);box(0,.95,-.2,.9,.12,.8,0xf2c200,g);for(const x of [-.5,.5])box(x,.14,.5,.14,.28,.28,0x222222,g);box(0,.18,-.6,.14,.22,.22,0x222222,g);passer(g,-26,3.2,0)}
 {const g=new T.Group();box(0,.22,0,.22,.2,.5,0x8a5a2b,g);box(0,.36,-.3,.18,.18,.18,0x8a5a2b,g);passer(g,-23,-1.2,30)}
 {const g=new T.Group();box(0,.6,0,.08,.08,1.2,0x3a6b8a,g);box(0,.3,.5,.06,.6,.06,0x222222,g);box(0,.3,-.5,.06,.6,.06,0x222222,g);box(0,1.1,0,.3,.7,.25,0xe8e0c8,g);box(0,1.6,0,.2,.2,.2,0x92583d,g);passer(g,-30,4.5,10)}
 const ball=new T.Mesh(new T.SphereGeometry(.105,16,12),new T.MeshStandardMaterial({color:0xe4fa28,emissive:0x687500}));ball.userData.dynamic=true;scene.add(ball);
 camera.position.set(.15,2.65,5.75);camera.lookAt(.15,1.72,-10);
 const animateOcean=createOcean(canvas);

 let replayOn=false,cheerT=0,fxClock=0,lastW=0,lastH=0;
 // Replay swaps to a side view on a plain background (the painted plate only matches the batting camera).
 // Returns whether the replay started; the software renderer cannot change camera, so it does not replay.
 function setReplay(on){const ok=on&&!!gpu;replayOn=ok;scene.background=ok?new T.Color(0x20423d):null;return ok}
 function cheer(seconds){cheerT=Math.max(cheerT,seconds)}

 let composer=null,renderPass=null;
 if(gpu&&BLOOM){renderPass=new RenderPass(scene,camera);composer=new EffectComposer(renderer);composer.addPass(renderPass);composer.addPass(new UnrealBloomPass(new T.Vector2(256,256),.28,.4,.92));composer.addPass(new OutputPass())}

 function render(time,st,shotType='straight-drive'){updateFx(time);const swing=st.swing,windup=st.windup;const w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
 animateOcean(time,w,h);
 const cam=replayOn?replayCam:camera;cam.aspect=w/h;cam.updateProjectionMatrix();
 const progress=swing>0?1-swing:0,active=swing>0,cover=shotType==='cover-drive',pull=shotType==='pull',cut=shotType==='cut',sweep=shotType==='sweep';
 let swingX=0,swingY=0,lean=0,step=0;
 if(active){const wind=Math.min(1,progress/.18),follow=Math.max(0,Math.min(1,(progress-.18)/.82));swingX=-.65*(1-wind)+2.05*follow;swingY=(cover?-.34:pull?.28:cut?.52:sweep?-.48:0)*follow;lean=(sweep?.2:.035)*Math.sin(follow*Math.PI);step=Math.sin(Math.min(1,progress*3)*Math.PI)}
 bat.arms.rotation.x=active?swingX:.12+.025*Math.sin(time*2.1);bat.arms.rotation.y=swingY;
 bat.root.rotation.y=st.running?(st.runDir>0?Math.PI:0):active?(cover?-.32:pull?.42:cut?.55:sweep?-.3:.16)*Math.sin(Math.min(1,progress*1.4)*Math.PI):.06*Math.sin(time*1.4);
 bat.root.rotation.x=lean;bat.root.position.y=sweep&&active?-.12*Math.sin(Math.min(1,progress*2)*Math.PI):.015*Math.sin(time*2.2);
 bat.legs[0].rotation.x=active?step*(cover||sweep?-.35:.2):.018*Math.sin(time*1.8);bat.legs[1].rotation.x=active?-step*(cover||sweep?.16:.28):-.018*Math.sin(time*1.8);
 bat.root.position.z=.03+st.runnerZ;
 const sprint=st.running?Math.sin(time*16)*.7:0;if(st.running){bat.legs[0].rotation.x=sprint;bat.legs[1].rotation.x=-sprint;bat.arms.rotation.x=.5*Math.sin(time*16)}
 nonStriker.root.position.z=st.nsZ;nonStriker.root.rotation.y=st.running?(st.runDir>0?0:Math.PI):Math.PI;
 nonStriker.legs[0].rotation.x=st.running?-sprint:0;nonStriker.legs[1].rotation.x=st.running?sprint:0;
 // Bowler: run-up, then the arm comes over and follows through after release.
 const bowling=st.phase==='windup',release=st.phase==='delivery'?st.release||0:0;bowler.root.position.z=-16.5-(1-st.runup)*4;
 bowler.legs[0].rotation.x=bowling?Math.sin(time*14)*.7:0;bowler.legs[1].rotation.x=bowling?-Math.sin(time*14)*.7:0;
 bowler.arms.rotation.x=st.phase==='windup'?windup*Math.PI*1.8:st.phase==='delivery'?Math.PI*1.8+.5*Math.sin(release*Math.PI):0;
 bowler.root.position.y=.025*Math.sin(time*3)+(bowling?Math.abs(Math.sin(time*7))*.06:0);
 // Fielders: each pose sets the body position. Run, crouch, dive and throw are visually distinct.
 st.fielders.forEach((f,i)=>{const v=fielderViews[i],pose=f.pose||'idle';
  v.root.position.set(f.x,pose==='crouch'?0:0,f.z);v.root.rotation.y=f.moving?f.face:(st.fielded?v.root.rotation.y:Math.PI+Math.max(-.6,Math.min(.6,-f.x*.02)));
  const run=f.moving?Math.sin(time*15+i)*.75:.02*Math.sin(time*2+i);
  v.root.rotation.z=pose==='dive'?1.05:0;
  v.root.position.y=pose==='crouch'?-.12:pose==='dive'?.12:f.moving?Math.abs(Math.sin(time*15+i))*.05:0;
  v.legs[0].rotation.x=pose==='crouch'?-.9:pose==='dive'?-.2:run;v.legs[1].rotation.x=pose==='crouch'?-.9:pose==='dive'?.2:-run;
  v.arms.rotation.x=pose==='throw'?-1.7:pose==='dive'?-2.4:pose==='crouch'?-.6:f.moving?-run*.6:.1});
 // Umpire raises both arms on a wicket or a six.
 umpire.arms.rotation.x=st.signal?-2.6:.1;
 // Crowd cheers for a boundary. Spectators idle otherwise.
 spectators.forEach((sp,i)=>{const on=cheerT>0;sp.arms.rotation.x=on?-2.6+Math.sin(time*14+i)*.25:.08;sp.root.position.y=on?Math.abs(Math.sin(time*9+i))*.08:0});
 // Passers loop across the background.
 for(const p of passers){const x=(((time*p.speed+p.offset)%80)+80)%80-40;p.g.position.set(x,0,p.z)}
 if(composer){renderPass.camera=cam;if(w!==lastW||h!==lastH){composer.setSize(w,h);lastW=w;lastH=h}composer.render()}else renderer.render(scene,cam)}
 // Short dust and spark puffs for bounces and contact. Pooled, so nothing is allocated per frame.
 const puffGeo=new T.SphereGeometry(.035,5,4);
 const puffs=Array.from({length:40},()=>{const m=new T.Mesh(puffGeo,new T.MeshBasicMaterial({color:0xffffff}));m.visible=false;m.userData.dynamic=true;m.userData.life=0;m.userData.vel=new T.Vector3();scene.add(m);return m});
 function burst(x,y,z,color,count=8,power=1){let made=0;for(const m of puffs){if(m.visible)continue;const a=Math.random()*Math.PI*2,up=.6+Math.random()*.8;
  m.position.set(x,Math.max(.02,y),z);m.material.color.set(color);m.userData.vel.set(Math.cos(a)*.9*power,up*power,Math.sin(a)*.9*power);m.userData.life=.45+Math.random()*.25;m.visible=true;m.scale.setScalar(1);if(++made>=count)break}}
 function updateFx(time){const dt=Math.min(.05,Math.max(0,time-fxClock));fxClock=time;cheerT=Math.max(0,cheerT-dt);for(const m of puffs){if(!m.visible)continue;m.userData.life-=dt;if(m.userData.life<=0){m.visible=false;continue}
  m.userData.vel.y-=6*dt;m.position.addScaledVector(m.userData.vel,dt);if(m.position.y<.02){m.position.y=.02;m.userData.vel.set(0,0,0)}m.scale.setScalar(Math.max(.2,m.userData.life*2.2))}}
 return {render,ball,burst,setReplay,cheer}
}
