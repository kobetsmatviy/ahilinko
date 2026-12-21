/* Deterministic, original drum patterns. A domain is a seed, never a live SEO scan. */
(function(root){
'use strict';
const instruments=['hat','snare','kick','crash'];
function normalize(value){
  const raw=String(value||'').trim();
  if(!raw||raw.length>300)throw Error('Enter a valid website domain.');
  let parsed;
  try{parsed=new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw)?raw:'https://'+raw);}catch{throw Error('Enter a valid website domain.');}
  let host=parsed.hostname.toLowerCase().replace(/\.$/,'').replace(/^www\./,'');
  if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password||!host.includes('.')||host.length>253||!host.split('.').every(s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(s)))throw Error('Enter a valid website domain, e.g. example.com.');
  return host;
}
function hash(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let b=seed>>>0;return ()=>{b=(b+0x6D2B79F5)>>>0;let t=b;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const eighth=[0,2,4,6,8,10,12,14];
const styles=[
{name:'Rock',min:95,max:142,hat:eighth,kick:[[0,8],[0,6,8,10],[0,3,8,14],[0,7,8,11]],snare:[4,12],fill:[[13,14,15],[14,15]]},
{name:'Funk',min:88,max:125,hat:[0,2,3,4,6,8,10,11,12,14,15],kick:[[0,3,6,10],[0,6,8,11],[0,2,7,10,14],[0,3,8,10,15]],snare:[4,12],ghost:[7,10,15],fill:[[13,15],[13,14,15]]},
{name:'Jazz',min:105,max:165,hat:[0,4,6,8,12,14],kick:[[0,8],[0,10],[0,6,12],[0,8,14]],snare:[4,12],ghost:[7,10],swing:.62,fill:[[14,15],[13,15]]},
{name:'Metal',min:140,max:188,hat:eighth,kick:[[0,1,2,3,8,9,10,11],[0,2,6,7,8,10,14,15],[0,1,2,8,9,10,14],[0,2,4,6,8,10,12,14]],snare:[4,12],fill:[[12,13,14,15],[13,14,15]]},
{name:'Hip-hop',min:72,max:105,hat:[0,2,4,6,8,10,12,14],kick:[[0,5,8,11],[0,3,10],[0,6,8,14],[0,3,7,10]],snare:[4,12],ghost:[15],swing:.32,fill:[[14,15],[15]]},
{name:'Disco',min:112,max:135,hat:eighth,kick:[[0,4,8,12]],snare:[4,12],fill:[[14,15],[13,15]]},
{name:'Punk',min:155,max:190,hat:eighth,kick:[[0,2,8,10],[0,2,6,8,10,14],[0,6,8,14],[0,4,8,10,14]],snare:[4,12],fill:[[13,14,15],[12,14,15]]},
{name:'Breakbeat',min:112,max:155,hat:[0,2,3,6,8,10,12,14],kick:[[0,5,10],[0,3,8,11],[0,6,10,14],[0,2,7,11]],snare:[4,12],ghost:[7,15],fill:[[13,15],[13,14,15]]}
];
const choose=(random,items)=>items[Math.floor(random()*items.length)];
const clean=hits=>[...new Set(hits)].sort((a,b)=>a-b);
function generate(value){
 const domain=normalize(value),seed=hash(domain),random=rng(seed);
 const style=choose(random,styles),bpm=style.min+Math.floor(random()*(style.max-style.min+1));
 const baseKick=choose(random,style.kick);
 const pattern=Array.from({length:4},(_,bar)=>{
  const kick=[...(bar===1||bar===3?choose(random,style.kick):baseKick)];
  const hat=[...style.hat],snare=[...style.snare],crash=bar===0||bar===2&&random()>.45?[0]:[];
  if(bar===1||bar===2){
   if(style.name==='Disco'){hat.push(15);}
   else if(style.name==='Jazz'){if(random()>.5)hat.push(2);else hat.push(10);}
   else {hat.push(choose(random,[1,5,9,13]));}
   if(style.ghost&&random()>.35)snare.push(choose(random,style.ghost));
  }
  if(bar===3){
   const fill=choose(random,style.fill);
   snare.push(...fill);
   for(let i=hat.length-1;i>=0;i--)if(fill.includes(hat[i])&&hat[i]>=13)hat.splice(i,1);
   if(style.name!=='Disco'&&random()>.35)kick.push(14);
  }
  return Object.fromEntries(Object.entries({hat,snare,kick,crash}).map(([k,hits])=>[k,clean(hits)]));
 });
 return {domain,seed,bpm,style:style.name,pattern,bars:pattern.length,swing:style.swing||0,version:2};
}
// Delay the offbeat eighth notes in swung styles; bar boundaries remain exact.
function stepOffset(track,step){return step+(step%4===2?(track.swing||0):0);}
function currentStep(track,elapsedSteps){if(elapsedSteps<0)return -1;const step=Math.floor(elapsedSteps+1e-7);return stepOffset(track,step)>elapsedSteps+1e-7?step-1:step;}
root.AhilinkoGenerator={normalize,hash,generate,instruments,stepOffset,currentStep};
if(typeof module!=='undefined')module.exports=root.AhilinkoGenerator;
})(typeof window!=='undefined'?window:globalThis);
