export function createAudio(){
 let context,master,ambience,enabled=true,started=false;
 function unlock(){
  if(!context){
   context=new AudioContext();
   master=context.createGain();master.gain.value=0.65;master.connect(context.destination);
   ambience=context.createGain();ambience.gain.value=0.18;ambience.connect(master);
  }
  if(context.state==='suspended')context.resume();
  if(!started){started=true;startOcean()}
 }
 function startOcean(){
  const length=context.sampleRate*2,buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(.55+.45*Math.sin(i/length*Math.PI));
  const source=context.createBufferSource();source.buffer=buffer;source.loop=true;
  const low=context.createBiquadFilter();low.type='lowpass';low.frequency.value=470;
  const gain=context.createGain();gain.gain.value=.14;
  source.connect(low);low.connect(gain);gain.connect(ambience);source.start();
 }
 function tone(freq,duration,type='sine',volume=.1,slide=0){
  if(!enabled||!context||context.state!=='running')return;
  const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,context.currentTime);
  if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(40,freq+slide),context.currentTime+duration);
  gain.gain.setValueAtTime(volume,context.currentTime);gain.gain.exponentialRampToValueAtTime(.001,context.currentTime+duration);
  osc.connect(gain);gain.connect(master);osc.start();osc.stop(context.currentTime+duration);
 }
 function noise(duration,volume,frequency){
  if(!enabled||!context||context.state!=='running')return;
  const length=Math.ceil(context.sampleRate*duration),buffer=context.createBuffer(1,length,context.sampleRate),samples=buffer.getChannelData(0);
  for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*(1-i/length);
  const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  src.buffer=buffer;filter.type='lowpass';filter.frequency.value=frequency;gain.gain.value=volume;
  src.connect(filter);filter.connect(gain);gain.connect(master);src.start();
 }
 return {
  unlock,
  setEnabled(value){enabled=value;if(ambience)ambience.gain.setTargetAtTime(value?.18:0,context.currentTime,.08)},
  get enabled(){return enabled},
  bounce(){noise(.085,.24,700);tone(125,.11,'triangle',.12,-35)},
  bat(type){noise(.1,type==='loft'?.36:.3,1700);tone(type==='loft'?215:260,.09,'triangle',.22,110)},
  wicket(){noise(.2,.4,900);tone(190,.28,'sawtooth',.11,-100)},
  cheer(big=false){for(let i=0;i<5;i++){const f=big?520:390;tone(f+Math.random()*220,.22,'sawtooth',.035,80)}}
 }
}
