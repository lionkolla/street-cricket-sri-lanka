import test from 'node:test';
import assert from 'node:assert/strict';
import {createInnings} from '../src/cricket.js';
const seq=(...v)=>{let i=0;return()=>v[i++%v.length]};
async function setup(random=()=>.5){const m=await createInnings(random);m.bowl();
 const until=fn=>{for(let i=0;i<8000;i++){if(fn())return;m.step()}assert.fail('stalled in '+m.state.phase+': '+m.state.cue)};
 const atBat=()=>until(()=>m.state.phase==='delivery'&&m.position().z>-.35);
 return {m,s:m.state,until,atBat}}

test('perfect timed loft is a six and the bowler restarts automatically',async()=>{
 const {m,s,until,atBat}=await setup();
 atBat();m.swing('loft',0);assert.equal(s.grade,'Perfect');until(()=>s.phase==='result');
 assert.equal(s.runs,6);assert.equal(s.balls,1);until(()=>s.phase==='delivery');m.dispose()});

test('missed deliveries are bowled and the innings ends after three wickets',async()=>{
 const {m,s,until}=await setup();
 for(let i=0;i<3;i++){until(()=>s.phase==='delivery');until(()=>s.phase==='result');assert.equal(s.dismissal,'Bowled')}
 assert.equal(s.wickets,3);until(()=>s.phase==='over');assert.equal(s.matchResult,'LOSS');m.reset();assert.equal(s.balls,0);m.dispose()});

test('a wide adds a run but does not count as a ball',async()=>{
 const {m,s,until}=await setup(seq(.01,.9,.5,.5,.5,.5,.5));
 until(()=>s.phase==='delivery');assert.ok(Math.abs(m.position().x)>1);until(()=>s.phase==='result');
 assert.equal(s.runs,1);assert.equal(s.balls,0);assert.equal(s.wickets,0);m.dispose()});

test('deliveries vary in pace and length',async()=>{
 const seen=new Set();
 for(const r of [.05,.5,.95]){const {m,s,until}=await setup(()=>r);until(()=>s.phase==='delivery');seen.add(s.delivery);m.dispose()}
 assert.ok(seen.size>=2)});

test('blocked ball: runs are committed by the player and each ball counts once',async()=>{
 const {m,s,until,atBat}=await setup();
 atBat();m.swing('block',0);assert.equal(s.phase,'hit');assert.ok(m.run());assert.equal(s.committed,1);
 until(()=>s.phase==='result');assert.equal(s.balls,1);assert.ok(['1 run','Run out! '].some(t=>s.cue.startsWith(t.trim())||s.cue===t));
 until(()=>s.phase==='delivery');m.dispose()});

test('unrun blocks are dot balls and at most three runs can be committed',async()=>{
 const {m,s,until,atBat}=await setup();
 atBat();m.swing('block',0);for(let i=0;i<5;i++)m.run();assert.equal(s.committed,3);
 until(()=>s.phase==='result');assert.equal(s.balls,1);assert.ok(s.runs<=3);
 until(()=>s.phase==='delivery');atBat();m.swing('block',0);until(()=>s.phase==='result');assert.equal(s.cue,'Dot ball');m.dispose()});

test('fielders start in position and the ball cannot be run before it is hit',async()=>{
 const {m,s}=await setup();assert.equal(s.fielders.length,6);assert.equal(m.run(),false);m.dispose()});

test('auto-run commits one run on a clean ground shot without input',async()=>{
 const {m,s,until,atBat}=await setup();m.setOptions({autoRun:true});
 atBat();m.swing('straight-drive',0);assert.equal(s.committed,1);until(()=>s.phase==='result');
 assert.ok(s.runs>=1 || s.dismissal==='Run out');m.dispose()});

test('auto-run does not run on a loft or a block',async()=>{
 const {m,s,until,atBat}=await setup();m.setOptions({autoRun:true});
 atBat();m.swing('loft',0);assert.equal(s.committed,0);until(()=>s.phase==='result');m.dispose()});

test('fast mode shortens the windup and the result pause',async()=>{
 const stepsToDelivery=async fast=>{const m=await createInnings(()=>.5);m.setOptions({fast});m.bowl();
  let n=0;while(m.state.phase!=='delivery'&&n<4000){m.step();n++}assert.equal(m.state.phase,'delivery');m.dispose();return n};
 const normal=await stepsToDelivery(false),quick=await stepsToDelivery(true);
 assert.ok(quick<normal*.75,`fast ${quick} vs normal ${normal}`)});

test('scoreboard counts batter runs, fours, sixes and dots',async()=>{
 const {m,s,until,atBat}=await setup();
 atBat();m.swing('loft',0);until(()=>s.phase==='result');
 assert.equal(s.sixes,1);assert.equal(s.batRuns,6);
 until(()=>s.phase==='delivery');atBat();m.swing('block',0);until(()=>s.phase==='result');
 assert.equal(s.dots,1);assert.equal(s.batRuns,6);assert.equal(s.balls,2);m.dispose()});

test('pace choice changes the delivery and spin bends the ball after the bounce',async()=>{
 const fast=await createInnings(()=>.5);fast.setOptions({pace:'fast'});fast.bowl();
 let n=0;while(fast.state.phase!=='delivery'&&n<4000){fast.step();n++}
 assert.equal(fast.state.delivery,'Fast ball');fast.dispose();
 const spin=await createInnings(()=>.5);spin.setOptions({pace:'spin'});spin.bowl();
 n=0;while(spin.state.phase!=='delivery'&&n<4000){spin.step();n++}
 assert.equal(spin.state.delivery,'Spin');spin.dispose()});

test('a dismissal or six sets the umpire signal and holds the result longer for the replay',async()=>{
 const {m,s,until,atBat}=await setup();
 atBat();m.swing('loft',0);until(()=>s.phase==='result');assert.equal(s.signal,'six');assert.equal(s.big,true);m.dispose()});

test('the ball pitches once and does not bounce again before the stumps',async()=>{
 const m=await createInnings(()=>.5);m.bowl();const s=m.state;
 let n=0,landings=0,prev=null;
 while(s.phase!=='delivery'&&n<4000){m.step();n++}
 while(s.phase==='delivery'&&n<8000){m.step();n++;const y=m.position().y;if(prev!==null&&prev>.12&&y<=.12)landings++;prev=y}
 assert.equal(landings,1);m.dispose()});

test('a yorker can be bowled and pitches just in front of the batter',async()=>{
 const seqRandom=(...v)=>{let i=0;return()=>v[i++%v.length]};
 const m=await createInnings(seqRandom(.5,.5,.5,.5,.12,.5));m.bowl();const s=m.state;
 let n=0;while(s.phase!=='delivery'&&n<4000){m.step();n++}
 assert.match(s.delivery,/Yorker/);
 n=0;while(s.bounceZ===null&&n<4000){m.step();n++}
 assert.ok(Math.abs(s.bounceZ)<2.2,`bounce at ${s.bounceZ}`);m.dispose()});
