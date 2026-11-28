import './style.css';
import {createScene} from './scene.js';
import {createInnings,STEP} from './cricket.js';
import {createAudio} from './audio.js';
const el=id=>document.getElementById(id);
async function start(){
 const match=await createInnings(),s=match.state,view=createScene(el('field')),audio=createAudio();
 let aim=0,last=0,acc=0,signature='',lastBounce=0,selectedShot='straight-drive',prevPhase='',prevWickets=0,prevRuns=0;

 // Player options persist between visits; saving is best-effort.
 const saved=(()=>{try{return JSON.parse(localStorage.getItem('sc-opts')||'{}')}catch{return {}}})();
 const opts={autoRun:!!saved.autoRun,fast:!!saved.fast};
 function applyOpts(){
  match.setOptions(opts);
  for(const [id,on,label] of [['autorun',opts.autoRun,'AUTO RUN'],['fast',opts.fast,'FAST']]){const b=el(id);b.textContent=label+' '+(on?'ON':'OFF');b.setAttribute('aria-pressed',String(on))}
  try{localStorage.setItem('sc-opts',JSON.stringify(opts))}catch{}}
 el('autorun').onclick=()=>{opts.autoRun=!opts.autoRun;applyOpts()};
 el('fast').onclick=()=>{opts.fast=!opts.fast;applyOpts()};
 applyOpts();

 const soundButton=el('sound');soundButton.onclick=()=>{audio.unlock();audio.setEnabled(!audio.enabled);soundButton.textContent=audio.enabled?'SOUND ON':'SOUND OFF'};
 window.addEventListener('pointerdown',()=>audio.unlock(),{once:true});window.addEventListener('keydown',()=>audio.unlock(),{once:true});

 // Bowling is automatic: the first ball starts now and each next ball follows the result.
 // The only button left is Play again after the innings ends.
 function action(){if(s.phase==='over'){match.reset();match.bowl()}}
 el('action').onclick=action;match.bowl();

 document.querySelectorAll('[data-shot]').forEach(button=>button.onclick=()=>{selectedShot=button.dataset.shot;document.querySelectorAll('[data-shot]').forEach(option=>option.classList.toggle('selected',option===button))});

 // Left tap/click: shot while the ball is coming, run once it has been hit.
 const field=el('field');function point(e){aim=Math.max(-1,Math.min(1,2*e.clientX/innerWidth-1))}
 const act={loft:()=>match.swing('loft',aim),block:()=>match.swing('block',aim),run:()=>match.run()};
 field.onpointermove=point;field.oncontextmenu=e=>e.preventDefault();
 field.onpointerdown=e=>{point(e);if(s.phase==='hit'){if(e.button===0)match.run();return}if(e.button===0||e.button===2)match.swing(e.button===2?'loft':selectedShot,aim)};
 // On-screen buttons act instantly on touch-down so timing stays tight on phones.
 document.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();audio.unlock();act[b.dataset.act]()}));
 window.onkeydown=e=>{if(e.repeat)return;if(e.code==='Space'){e.preventDefault();match.swing('block',aim)}if(e.code==='KeyL')match.swing('loft',aim);if(e.code==='KeyR')match.run();if(e.code==='Enter'&&document.activeElement!==el('action'))action()};

 function draw(now){acc+=Math.min(.1,(now-last)/1000);last=now;while(acc>=STEP){match.step();acc-=STEP}
  if(s.bounceCount!==lastBounce){if(s.bounceCount>lastBounce)audio.bounce();lastBounce=s.bounceCount}
  if(s.phase!==prevPhase){
   if(s.phase==='hit')audio.bat(s.cue.includes('Lofted')?'loft':'drive');
   if(s.phase==='result'){if(s.wickets>prevWickets)audio.wicket();else if(s.runs-prevRuns>=4)audio.cheer(s.runs-prevRuns===6)}
   prevPhase=s.phase;prevWickets=s.wickets;prevRuns=s.runs}
  view.ball.position.copy(match.position());view.ball.visible=!['over','result','ready'].includes(s.phase);view.render(now/1000,s,s.swingType||selectedShot);
  const key=[s.phase,s.cue,s.grade,s.balls,s.committed,s.fielded].join('|');if(key!==signature){signature=key;
   el('cue').textContent=s.cue;
   const contact=s.shotQuality!=null?' · '+(s.shotQuality>.8?'CLEAN CONTACT':s.shotQuality>.55?'OK CONTACT':'OFF CENTRE'):'';
   el('grade').textContent=s.phase==='hit'&&s.committed?'RUNNING × '+s.committed:s.grade+contact;
   el('score').innerHTML=s.runs+' <em>/</em> '+s.wickets;el('target').textContent=s.target;el('overs').textContent=Math.floor(s.balls/6)+'.'+s.balls%6;
   let count=s.balls%6;if(s.balls&&count===0&&(s.phase==='result'||s.phase==='over'))count=6;
   el('history').innerHTML=Array.from({length:6},(_,i)=>i<count?'<span class="filled">'+s.history[s.balls-count+i]+'</span>':'<span>·</span>').join('');
   // Show only the controls that matter right now.
   const bowling=s.phase==='delivery'||s.phase==='windup',inPlay=s.phase==='hit',canRun=inPlay&&s.committed<3;
   el('meter').hidden=s.phase!=='delivery';
   el('loft').hidden=el('block').hidden=!bowling;el('loft').disabled=el('block').disabled=!bowling;
   el('run').hidden=!inPlay;el('run').disabled=!canRun;el('run').classList.toggle('hot',canRun&&!s.committed);
   el('action').hidden=s.phase!=='over';el('action').textContent='Play again';
  }
  el('needle').style.left=(s.timing*100)+'%';requestAnimationFrame(draw)}requestAnimationFrame(draw)
}
start().catch(error=>{console.error(error);el('cue').textContent='Could not start the game';el('grade').textContent='Enable WebGL 2 in your browser, then reload.'})
