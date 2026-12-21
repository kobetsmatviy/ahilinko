(function(root){
'use strict';
let context,master,noise,volume=1,loading;
const manifest={kick:['kick-01.wav'],snare:['snare-01.wav','snare-02.wav','snare-03.wav'],hat:['hihat-closed.wav'],crash:['crash-01.wav','crash-02.wav']};
const levels={kick:.88,snare:.76,hat:.38,crash:.50};
const bank={},counters={},autoSources=new Set();
// Same licensed acoustic kit, with audible era-specific tuning and filtering.
const kits={n:{rate:1,filter:null,scale:1},v:{rate:.82,filter:'lowpass',freq:3200,scale:.72},c:{rate:.92,filter:'lowshelf',freq:250,gain:5,scale:.88},i:{rate:1.06,filter:'highshelf',freq:3400,gain:-4,scale:1.05},m:{rate:1.18,filter:'highshelf',freq:3200,gain:5,scale:1.28}};
let kit=kits.n;
function setKit(name){kit=kits[name]||kits.n;return kit;}
function ownSource(source,auto,...nodes){
 if(auto)autoSources.add(source);
 source.onended=()=>{autoSources.delete(source);source.disconnect();for(const node of nodes)node.disconnect();};
}
function cancelAuto(){
 for(const source of autoSources){try{source.stop();}catch{}}
 autoSources.clear();
}
// Embedded PCM data works over HTTP, GitHub Pages and file://, without fetch/CORS.
function decodePcm16(encoded){
 if(typeof encoded!=='string')throw Error('Missing embedded WAV data');
 const raw=atob(encoded),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 const view=new DataView(bytes.buffer);
 const tag=i=>String.fromCharCode(bytes[i],bytes[i+1],bytes[i+2],bytes[i+3]);
 if(bytes.length<12||tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('Invalid WAV header');
 let channels=0,rate=0,bits=0,format=0,offset=-1,length=0;
 for(let i=12;i+8<=bytes.length;){
  const size=view.getUint32(i+4,true),data=i+8;
  if(data+size>bytes.length)throw Error('Truncated WAV');
  if(tag(i)==='fmt '&&size>=16){format=view.getUint16(data,true);channels=view.getUint16(data+2,true);rate=view.getUint32(data+4,true);bits=view.getUint16(data+14,true);}
  if(tag(i)==='data'){offset=data;length=size;}
  i=data+size+(size%2);
 }
 if(format!==1||bits!==16||channels<1||channels>2||!rate||offset<0||length%(channels*2)!==0||!length)throw Error('Unsupported PCM WAV');
 const frames=length/(channels*2),buffer=context.createBuffer(channels,frames,rate);
 let peak=0;
 for(let c=0;c<channels;c++){const output=buffer.getChannelData(c);for(let i=0;i<frames;i++){const value=view.getInt16(offset+(i*channels+c)*2,true)/32768;output[i]=value;peak=Math.max(peak,Math.abs(value));}}
 if(!peak)throw Error('Silent WAV');
 return {buffer,peak};
}
function loadSamples(){
 for(const [kind,files] of Object.entries(manifest)){
  bank[kind]=[];
  for(const file of files){
   try{const {buffer,peak}=decodePcm16(root.AhilinkoSamples?.[file]);bank[kind].push({buffer,gain:Math.min(3,levels[kind]/peak)});}
   catch(error){console.warn('[Ahilinko] Sample unavailable:',file,error.message);}
  }
 }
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
 source.buffer=item.buffer;source.playbackRate.value=(variation?variation.rate:.985+Math.random()*.03)*kit.rate;
 gain.gain.value=item.gain*accent*(variation?1:.92+Math.random()*.08);
 source.connect(gain);
 if(kit.filter){const eq=context.createBiquadFilter();eq.type=kit.filter;eq.frequency.value=kit.freq;if(kit.gain!==undefined)eq.gain.value=kit.gain;gain.connect(eq);eq.connect(master);ownSource(source,Boolean(variation),gain,eq);}
 else{gain.connect(master);ownSource(source,Boolean(variation),gain);}
 source.start(t);
 return true;
}
async function ready(){
 if(!context){
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)throw Error('Your browser does not support Web Audio.');
  context=new AC();master=context.createGain();master.gain.value=volume*.58;const compressor=context.createDynamicsCompressor();compressor.threshold.value=-15;compressor.ratio.value=4;master.connect(compressor);compressor.connect(context.destination);
  noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 }
 if(context.state==='suspended')await context.resume();
 if(!loading)loading=Promise.resolve().then(loadSamples);
 await loading;
 return context;
}
function setVolume(value){volume=Math.max(0,Math.min(1,value));if(master)master.gain.setTargetAtTime(volume*.58,context.currentTime,.025);}
function tone(t,type,freq,end,duration,level,auto){
 const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(freq*kit.rate,t);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end*kit.rate),t+duration*.75);gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(master);ownSource(osc,auto,gain);osc.start(t);osc.stop(t+duration+.005);
}
function noiseHit(t,filterType,freq,q,duration,level,auto){
 const s=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();s.buffer=noise;filter.type=filterType;filter.frequency.value=Math.min(18000,freq*kit.scale);filter.Q.value=q;gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);s.connect(filter);filter.connect(gain);gain.connect(master);ownSource(s,auto,filter,gain);s.start(t,Math.random()*.3);s.stop(t+duration+.005);
}
function hit(kind,t,accent=1,variation){
 if(!context)return; t=Math.max(t??context.currentTime,context.currentTime);
 if(sampleHit(kind,t,accent,variation))return;
 if(kind==='kick'){tone(t,'sine',145,43,.23,1.0*accent,Boolean(variation));tone(t,'triangle',82,43,.10,.15*accent,Boolean(variation));noiseHit(t,'lowpass',1200,.7,.022,.10*accent,Boolean(variation));}
 else if(kind==='snare'){tone(t,'triangle',205,137,.105,.30*accent,Boolean(variation));noiseHit(t,'bandpass',2100,.65,.18,.60*accent,Boolean(variation));noiseHit(t,'highpass',4500,.7,.105,.19*accent,Boolean(variation));}
 else if(kind==='hat'){noiseHit(t,'highpass',7600,.8,.065,.22*accent,Boolean(variation));noiseHit(t,'bandpass',10500,.65,.045,.12*accent,Boolean(variation));}
 else if(kind==='crash'){noiseHit(t,'highpass',5000,.65,.72,.25*accent,Boolean(variation));noiseHit(t,'bandpass',9200,.8,.56,.15*accent,Boolean(variation));}
 else if(kind==='click'){tone(t,'sine',accent>1?1100:800,accent>1?950:700,.045,.19,Boolean(variation));}
}
root.AhilinkoAudio={ready,hit,setVolume,setKit,cancelAuto,humanize,sampleStatus:()=>Object.fromEntries(Object.keys(manifest).map(k=>[k,bank[k]?.length??0])),now:()=>context?.currentTime??0,context:()=>context};
})(window);
