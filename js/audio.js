(function(root){
'use strict';
let context,master,noise,volume=.65;
async function ready(){
 if(!context){
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)throw Error('Your browser does not support Web Audio.');
  context=new AC();master=context.createGain();master.gain.value=volume*.58;const compressor=context.createDynamicsCompressor();compressor.threshold.value=-15;compressor.ratio.value=4;master.connect(compressor);compressor.connect(context.destination);
  noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 }
 if(context.state==='suspended')await context.resume();
 return context;
}
function setVolume(value){volume=Math.max(0,Math.min(1,value));if(master)master.gain.setTargetAtTime(volume*.58,context.currentTime,.025);}
function tone(t,type,freq,end,duration,level){
 const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration*.75);gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+duration+.005);
}
function noiseHit(t,filterType,freq,q,duration,level){
 const s=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();s.buffer=noise;filter.type=filterType;filter.frequency.value=freq;filter.Q.value=q;gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);s.connect(filter);filter.connect(gain);gain.connect(master);s.start(t,Math.random()*.3);s.stop(t+duration+.005);
}
function hit(kind,t,accent=1){
 if(!context)return; t=Math.max(t??context.currentTime,context.currentTime);
 if(kind==='kick'){tone(t,'sine',145,43,.23,1.0*accent);tone(t,'triangle',82,43,.10,.15*accent);noiseHit(t,'lowpass',1200,.7,.022,.10*accent);}
 else if(kind==='snare'){tone(t,'triangle',205,137,.105,.30*accent);noiseHit(t,'bandpass',2100,.65,.18,.60*accent);noiseHit(t,'highpass',4500,.7,.105,.19*accent);}
 else if(kind==='hat'){noiseHit(t,'highpass',7600,.8,.065,.22*accent);noiseHit(t,'bandpass',10500,.65,.045,.12*accent);}
 else if(kind==='crash'){noiseHit(t,'highpass',5000,.65,.72,.25*accent);noiseHit(t,'bandpass',9200,.8,.56,.15*accent);}
 else if(kind==='click'){tone(t,'sine',accent>1?1100:800,accent>1?950:700,.045,.19);}
}
root.AhilinkoAudio={ready,hit,setVolume,now:()=>context?.currentTime??0,context:()=>context};
})(window);
