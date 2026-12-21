(function(root){
'use strict';
function barsOf(pattern,bars=2){return Array.isArray(pattern)?pattern:Array.from({length:bars},()=>pattern);}
function buildTargets(pattern,bpm,bars=2){const step=60/bpm/4;let targets=[];barsOf(pattern,bars).forEach((bar,b)=>{for(const [kind,hits] of Object.entries(bar))for(const hit of hits)targets.push({kind,time:(b*16+hit)*step,used:false});});return targets.sort((a,b)=>a.time-b.time);}
class Challenge{
 constructor(pattern,bpm,bars=2){this.targets=buildTargets(pattern,bpm,bars);this.window=Math.min(.14,60/bpm/4*.72);this.reset();}
 reset(){for(const t of this.targets)t.used=false;this.score=0;this.combo=0;this.maxCombo=0;this.hitCount=0;this.extra=0;this.missed=0;this.quality=0;this.finished=false;}
 expire(time){for(const t of this.targets){if(!t.used&&time-t.time>this.window){t.used=true;this.missed++;this.combo=0;}}}
 hit(kind,time){if(this.finished)return {label:'Finished'};this.expire(time);let candidate=null,delta=Infinity;for(const t of this.targets){const d=Math.abs(t.time-time);if(!t.used&&t.kind===kind&&d<=this.window&&d<delta){candidate=t;delta=d;}}if(!candidate){this.extra++;this.combo=0;return {label:'Extra hit'};}candidate.used=true;this.hitCount++;this.combo++;this.maxCombo=Math.max(this.combo,this.maxCombo);const quality=Math.max(0,1-delta/this.window);this.quality+=quality;this.score+=Math.round(50+50*quality)+Math.min(this.combo-1,20)*2;return {label:delta<=.035?'Perfect':delta<=.075?'Good':'Close',delta};}
 finish(){this.expire(Infinity);this.finished=true;return this.stats();}
 stats(){return {accuracy:Math.round(100*this.quality/Math.max(1,this.finishingTotal())),score:this.score,combo:this.combo,maxCombo:this.maxCombo,hitCount:this.hitCount,missed:this.missed,extra:this.extra};}
 finishingTotal(){return (this.finished?this.targets.length: Math.max(1,this.hitCount+this.missed))+this.extra;}
}
// The current group waits for each required instrument, with no timing limit.
class GuidedChallenge{
 constructor(pattern,bars=2){
  this.groups=[];this.targets=[];
  const sequence=barsOf(pattern,bars);this.barCount=sequence.length;
  for(let bar=0;bar<sequence.length;bar++)for(let step=0;step<16;step++){
   const hits=Object.entries(sequence[bar]).filter(([,steps])=>steps.includes(step)).map(([kind])=>({kind,used:false,bar,step}));
   if(hits.length){this.groups.push({bar,step,hits});this.targets.push(...hits);}
  }
  this.position=0;this.hitCount=0;this.extra=0;this.score=0;this.combo=0;this.maxCombo=0;this.finished=this.groups.length===0;
 }
 current(){return this.finished?null:this.groups[this.position];}
 pending(){return (this.current()?.hits||[]).filter(t=>!t.used).map(t=>t.kind);}
 hit(kind){
  if(this.finished)return {label:'Finished',correct:false};
  const target=this.current().hits.find(t=>t.kind===kind&&!t.used);
  if(!target){this.extra++;this.combo=0;return {label:'Try again',correct:false};}
  target.used=true;this.hitCount++;this.combo++;this.maxCombo=Math.max(this.maxCombo,this.combo);this.score+=100+Math.min(this.combo-1,20)*2;
  if(this.pending().length===0){this.position++;this.finished=this.position>=this.groups.length;}
  return {label:'Correct',correct:true};
 }
 finish(){return this.stats();}
 stats(){return {accuracy:Math.round(100*this.hitCount/Math.max(1,this.hitCount+this.extra)),score:this.score,combo:this.combo,maxCombo:this.maxCombo,hitCount:this.hitCount,missed:0,extra:this.extra};}
}
// A ranked round waits for correct inputs but loops the fixed groove for 60 seconds.
class MinuteChallenge{
 constructor(pattern){this.pattern=pattern;this.loop=new GuidedChallenge(pattern);this.hitCount=0;this.extra=0;this.combo=0;this.maxCombo=0;this.finished=false;this.events=[];this.lastByKind={};this.duration=60000;}
 get groups(){return this.loop.groups;}
 get position(){return this.loop.position;}
 current(){return this.finished?null:this.loop.current();}
 pending(){return this.finished?[]:this.loop.pending();}
 hit(kind,ms){
  if(this.finished||!Number.isFinite(ms)||ms<0||ms>=this.duration){if(ms>=this.duration)this.finish();return {label:'Finished',correct:false};}
  if(!['hat','kick','snare','crash'].includes(kind)||this.events.length>=1500||ms<(this.events.at(-1)?.ms??0)||ms-(this.lastByKind[kind]??-1000)<25)return {label:'Ignored',correct:false,ignored:true};
  this.lastByKind[kind]=ms;this.events.push({kind,ms:Math.floor(ms)});
  const hit=this.loop.hit(kind);
  if(hit.correct){this.hitCount++;this.combo++;this.maxCombo=Math.max(this.maxCombo,this.combo);if(this.loop.finished)this.loop=new GuidedChallenge(this.pattern);}
  else{this.extra++;this.combo=0;}
  return hit;
 }
 finish(){this.finished=true;return this.stats();}
 stats(){return {accuracy:Math.round(100*this.hitCount/Math.max(1,this.hitCount+this.extra)),score:Math.max(0,this.hitCount-this.extra),combo:this.combo,maxCombo:this.maxCombo,hitCount:this.hitCount,extra:this.extra};}
}
root.AhilinkoGame={Challenge,GuidedChallenge,MinuteChallenge,buildTargets};if(typeof module!=='undefined')module.exports=root.AhilinkoGame;
})(typeof window!=='undefined'?window:globalThis);
