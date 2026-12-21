(function(root){
'use strict';
function buildTargets(pattern,bpm,bars=2){const step=60/bpm/4;let targets=[];for(let b=0;b<bars;b++)for(const [kind,hits] of Object.entries(pattern))for(const hit of hits)targets.push({kind,time:(b*16+hit)*step,used:false});return targets.sort((a,b)=>a.time-b.time);}
class Challenge{
 constructor(pattern,bpm,bars=2){this.targets=buildTargets(pattern,bpm,bars);this.window=Math.min(.14,60/bpm/4*.72);this.reset();}
 reset(){for(const t of this.targets)t.used=false;this.score=0;this.combo=0;this.maxCombo=0;this.hitCount=0;this.extra=0;this.missed=0;this.quality=0;this.finished=false;}
 expire(time){for(const t of this.targets){if(!t.used&&time-t.time>this.window){t.used=true;this.missed++;this.combo=0;}}}
 hit(kind,time){if(this.finished)return {label:'Finished'};this.expire(time);let candidate=null,delta=Infinity;for(const t of this.targets){const d=Math.abs(t.time-time);if(!t.used&&t.kind===kind&&d<=this.window&&d<delta){candidate=t;delta=d;}}if(!candidate){this.extra++;this.combo=0;return {label:'Extra hit'};}candidate.used=true;this.hitCount++;this.combo++;this.maxCombo=Math.max(this.combo,this.maxCombo);const quality=Math.max(0,1-delta/this.window);this.quality+=quality;this.score+=Math.round(50+50*quality)+Math.min(this.combo-1,20)*2;return {label:delta<=.035?'Perfect':delta<=.075?'Good':'Close',delta};}
 finish(){this.expire(Infinity);this.finished=true;return this.stats();}
 stats(){return {accuracy:Math.round(100*this.quality/Math.max(1,this.finishingTotal())),score:this.score,combo:this.combo,maxCombo:this.maxCombo,hitCount:this.hitCount,missed:this.missed,extra:this.extra};}
 finishingTotal(){return (this.finished?this.targets.length: Math.max(1,this.hitCount+this.missed))+this.extra;}
}
root.AhilinkoGame={Challenge,buildTargets};if(typeof module!=='undefined')module.exports=root.AhilinkoGame;
})(typeof window!=='undefined'?window:globalThis);
