(function(root){
'use strict';
let context,master,noise,volume=.65,loading;
const manifest={kick:['kick-01.wav'],snare:['snare-01.wav','snare-02.wav','snare-03.wav'],hat:['hihat-closed.wav'],crash:['crash-01.wav','crash-02.wav']};
const levels={kick:.88,snare:.76,hat:.38,crash:.50};
const bank={},counters={};
const base=new URL('../assets/sounds/',document.currentScript.src);
// Fetch before the first gesture; only create/resume AudioContext on demand.
const downloads=Object.fromEntries(Object.entries(manifest).map(([kind,files])=>[kind,files.map(async file=>{
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),2500);
 try{const response=await fetch(new URL(file,base),{signal:controller.signal});if(!response.ok)return null;return await response.arrayBuffer();}catch{return null;}finally{clearTimeout(timeout);}
})]));
async function loadSamples(){
 await Promise.all(Object.entries(downloads).map(async ([kind,files])=>{
  const decoded=await Promise.all(files.map(async file=>{
   try{const bytes=await file;if(!bytes)return null;const buffer=await context.decodeAudioData(bytes);let peak=0;
    for(let c=0;c<buffer.numberOfChannels;c++){const data=buffer.getChannelData(c);for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));}
    return peak>0?{buffer,gain:Math.min(3,levels[kind]/peak)}:null;
   }catch{return null;}
  }));
  bank[kind]=decoded.filter(Boolean);
 }));
}
function random01(seed){let h=2166136261;for(const ch of String(seed)){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return (h>>>0)/4294967296;}
function humanize(kind,step,seed){
 const pulse=step%4,baseVelocity=kind==='hat'?(pulse===0?.94:pulse===2?.76:.63):kind==='snare'?(pulse===0?.96:.82):kind==='kick'?(pulse===0?1:.87):.95;
 const key=seed+'|'+kind+'|'+step;
 return {velocity:Math.min(1,Math.max(.45,baseVelocity+(random01(key+'v')-.5)*.14)),rate:.985+random01(key+'p')*.03,variant:Math.floor(random01(key+'s')*12)};
}
function sampleHit(kind,t,accent,variation){
 const samples=bank[kind];if(!samples?.length)return false;
 const index=variation?variation.variant:(counters[kind]=(counters[kind]??-1)+1);
 const item=samples[index%samples.length],source=context.createBufferSource(),gain=context.createGain();
 source.buffer=item.buffer;source.playbackRate.value=variation?variation.rate:.985+Math.random()*.03;
 gain.gain.value=item.gain*accent*(variation?1:.92+Math.random()*.08);
 source.connect(gain);gain.connect(master);source.onended=()=>{source.disconnect();gain.disconnect();};source.start(t);
 return true;
}
async function ready(){
 if(!context){
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)throw Error('Your browser does not support Web Audio.');
  context=new AC();master=context.createGain();master.gain.value=volume*.58;const compressor=context.createDynamicsCompressor();compressor.threshold.value=-15;compressor.ratio.value=4;master.connect(compressor);compressor.connect(context.destination);
  noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 }
 if(context.state==='suspended')await context.resume();
 if(!loading)loading=loadSamples();
 await loading;
 return context;
}
function setVolume(value){volume=Math.max(0,Math.min(1,value));if(master)master.gain.setTargetAtTime(volume*.58,context.currentTime,.025);}
function tone(t,type,freq,end,duration,level){
 const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration*.75);gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+duration+.005);
}
function noiseHit(t,filterType,freq,q,duration,level){
 const s=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();s.buffer=noise;filter.type=filterType;filter.frequency.value=freq;filter.Q.value=q;gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);s.connect(filter);filter.connect(gain);gain.connect(master);s.start(t,Math.random()*.3);s.stop(t+duration+.005);
}
function hit(kind,t,accent=1,variation){
 if(!context)return; t=Math.max(t??context.currentTime,context.currentTime);
 if(sampleHit(kind,t,accent,variation))return;
 if(kind==='kick'){tone(t,'sine',145,43,.23,1.0*accent);tone(t,'triangle',82,43,.10,.15*accent);noiseHit(t,'lowpass',1200,.7,.022,.10*accent);}
 else if(kind==='snare'){tone(t,'triangle',205,137,.105,.30*accent);noiseHit(t,'bandpass',2100,.65,.18,.60*accent);noiseHit(t,'highpass',4500,.7,.105,.19*accent);}
 else if(kind==='hat'){noiseHit(t,'highpass',7600,.8,.065,.22*accent);noiseHit(t,'bandpass',10500,.65,.045,.12*accent);}
 else if(kind==='crash'){noiseHit(t,'highpass',5000,.65,.72,.25*accent);noiseHit(t,'bandpass',9200,.8,.56,.15*accent);}
 else if(kind==='click'){tone(t,'sine',accent>1?1100:800,accent>1?950:700,.045,.19);}
}
root.AhilinkoAudio={ready,hit,setVolume,humanize,sampleStatus:()=>Object.fromEntries(Object.keys(manifest).map(k=>[k,bank[k]?.length??0])),now:()=>context?.currentTime??0,context:()=>context};
})(window);
