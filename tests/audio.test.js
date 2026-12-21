'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function run(withBundle=true){
 const started=[],warnings=[],stopped=[];
 const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){}});
 const node=()=>({gain:param(),frequency:param(),Q:param(),threshold:param(),ratio:param(),playbackRate:param(),connect(){},disconnect(){},start(t){started.push({buffer:this.buffer,t,source:this});},stop(){stopped.push(this);}});
 class AudioContext {
  constructor(){this.state='suspended';this.sampleRate=48000;this.currentTime=1;this.destination={};}
  async resume(){this.state='running';}
  createGain(){return node();}
  createDynamicsCompressor(){return node();}
  createBuffer(channels,length,sampleRate){const data=Array.from({length:channels},()=>new Float32Array(length));return {numberOfChannels:channels,length,sampleRate,getChannelData:i=>data[i]};}
  createBufferSource(){return node();}
  createOscillator(){return node();}
  createBiquadFilter(){return node();}
 }
 const context=vm.createContext({window:{AudioContext},atob,console:{warn:(...args)=>warnings.push(args)}});
 if(withBundle){vm.runInContext(read('js/samples.js'),context);
  const samples=context.window.AhilinkoSamples;assert.equal(Object.keys(samples).length,7);
  for(const [file,encoded] of Object.entries(samples))assert.deepEqual(Buffer.from(encoded,'base64'),fs.readFileSync(path.join(root,'assets/sounds',file)));
 }
 vm.runInContext(read('js/audio.js'),context);
 return {A:context.window.AhilinkoAudio,started,warnings,stopped};
}
(async()=>{
 const {A,started,warnings,stopped}=run();await Promise.all([A.ready(),A.ready()]);
 assert.deepEqual(JSON.parse(JSON.stringify(A.sampleStatus())),{kick:1,snare:3,hat:1,crash:2});
 assert.equal(warnings.length,0);
 for(const k of ['kick','snare','hat','crash']){const h=A.humanize(k,0,'example.com');A.hit(k,2,h.velocity,h);}
 assert.equal(started.length,4);
 for(const s of started){assert.equal(s.t,2);assert.equal(s.buffer.numberOfChannels,2);assert.equal(s.buffer.sampleRate,44100);assert.ok(s.buffer.getChannelData(0).some(v=>v!==0));}
 A.setKit('v');A.hit('kick',2,1,{rate:1,variant:0});assert.equal(started.at(-1).source.playbackRate.value,.82);
 A.setKit('m');A.hit('kick',2,1,{rate:1,variant:0});assert.equal(started.at(-1).source.playbackRate.value,1.18);
 A.setKit('n');A.hit("kick");const manual=started.at(-1).source;A.cancelAuto();assert.equal(stopped.length,6);assert.ok(!stopped.includes(manual));
 const fallback=run(false);await fallback.A.ready();assert.equal(fallback.warnings.length,7);fallback.A.hit('kick');assert.equal(fallback.started.length,3);
 console.log('Audio tests passed: seven byte-identical recordings, decoded PCM buffers, four acoustic instruments, synthesis fallback; no fetch required.');
})().catch(e=>{console.error(e);process.exitCode=1;});
