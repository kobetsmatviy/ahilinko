/* Deterministic original rhythms, with optional versioned web-graph sonification. */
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
const NAME_SOUND='name-v2',UNRANKED_SOUND='pr-v1-unranked';
function validSound(value){return value===NAME_SOUND||typeof value==='string'&&/^(?:graph-v1-[0-3][0-3]|pr-v1-(?:[0-3]|unranked)|dna-v1-[un0-3]-[nvcim]-[ngsd])$/.test(value);}
function rankBand(rank){return rank<=100000?3:rank<=1000000?2:rank<=10000000?1:0;}
function soundFromData(data){
 const p=data?.latest?.pageRank;
 if(data?.status==='not_found')return UNRANKED_SOUND;
 return data?.status==='ok'&&Number.isSafeInteger(p)&&p>0?'pr-v1-'+rankBand(p):NAME_SOUND;
}
const KIT_NAMES={n:'Acoustic',v:'Vintage',c:'Classic Rock',i:'Indie',m:'Modern'};
function ageBand(age){
 if(age?.status!=='ok')return 'n';
 const year=new Date(age.registeredAt).getUTCFullYear();
 return !Number.isFinite(year)?'n':year<2000?'v':year<2010?'c':year<2020?'i':'m';
}
function rankTrend(data){
 if(data?.status!=='ok')return null;
 const latest=data.latest,previous=(data.history||[]).filter(p=>p.period!==latest.period&&Number.isSafeInteger(p.pageRank)&&p.pageRank>0).at(-1);
 if(!previous)return null;
 const change=(previous.pageRank-latest.pageRank)/previous.pageRank*100;
 return {change,previous:previous.period,latest:latest.period,band:change>=10?'g':change<=-10?'d':'s'};
}
function dnaSound(data,age){
 const rank=soundFromData(data),power=rank===UNRANKED_SOUND?'u':rank===NAME_SOUND?'n':rank.at(-1);
 const kit=ageBand(age),trend=rankTrend(data)?.band||'n';
 return power==='n'&&kit==='n'?NAME_SOUND:'dna-v1-'+power+'-'+kit+'-'+trend;
}
function soundProfile(sound){
 if(!validSound(sound)||sound===NAME_SOUND)return null;
 if(sound.startsWith('dna-v1-')){
  const [rank,kit,trend]=sound.split('-').slice(2),ranked=/^[0-3]$/.test(rank),power=ranked?Number(rank):0;
  return {dna:true,power,texture:power,label:rank==='u'?'Unranked':ranked?['Minimal','Steady','Driving','Heavy'][power]:'Name',unranked:rank==='u',noRank:rank==='n',kit,kitName:KIT_NAMES[kit],trend,trendOffset:trend==='g'?6:trend==='d'?-6:0};
 }
 if(sound===UNRANKED_SOUND)return {power:0,texture:0,label:'Unranked',unranked:true};
 const legacy=sound.startsWith('graph-v1-'),power=Number(legacy?sound.at(-2):sound.at(-1)),texture=legacy?Number(sound.at(-1)):power;
 return {power,texture,label:['Minimal','Steady','Driving','Heavy'][power],legacy};
}
function applyGraph(pattern,profile,seed){
 const {power,texture}=profile,random=rng(hash(seed+':graph-v1'));
 return pattern.map((bar,i)=>{
  if(profile.unranked)return {hat:[0,choose(random,[6,8,10])],snare:i===3?[4,12,15]:[4,12],kick:[i===2?choose(random,[0,2,8]):0],crash:i===0?[0]:[]};
  // The base style and backbeat remain recognizable. Add ordered layers as rank bands rise.
  const kick=[0,bar.kick.includes(8)?8:bar.kick.find(n=>n>=6)??8],snare=[4,12],hat=[0,4,8,12],crash=i===0?[0]:[];
  const kickExtras=bar.kick.filter(n=>!kick.includes(n));
  const extraKick=[choose(random,[2,3]),choose(random,[10,11,14])],extraHat=[choose(random,[1,3]),choose(random,[5,7]),choose(random,[9,11])];
  if(power>=1)kick.push(...kickExtras.slice(0,2));
  if(power>=2)kick.push(...kickExtras);
  if(power>=3)kick.push(...extraKick);
  if(texture>=1)hat.push(2,10,...bar.hat.filter(n=>n%4===0));
  if(texture>=2)hat.push(...bar.hat,6,14);
  if(texture>=3)hat.push(...extraHat);
  if(power>=2)snare.push(...bar.snare.filter(n=>n!==4&&n!==12&&n<13));
  if(i===3){snare.push(15);if(power>=1)snare.push(14);if(power>=2)snare.push(13);if(power>=3)snare.push(...bar.snare.filter(n=>n>=12));}
  if(texture>=2&&i===2)crash.push(0);
  if(texture>=3&&i===3)crash.push(12);
  return Object.fromEntries(Object.entries({hat,snare,kick,crash}).map(([k,hits])=>[k,clean(hits)]));
 });
}
function generate(value,sound=NAME_SOUND){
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
  if(!validSound(sound))sound=NAME_SOUND;
 const profile=soundProfile(sound),finalPattern=profile&&!profile.noRank?applyGraph(pattern,profile,seed):pattern;
 const rankTempo=profile&&!profile.noRank?Math.max(72,Math.min(190,bpm+(profile.power-1)*5)):bpm;
 const tempo=Math.max(72,Math.min(190,rankTempo+(profile?.trendOffset||0)));
 if(profile?.dna)profile.appliedTrend=tempo-rankTempo;
 return {domain,seed,bpm:tempo,style:style.name,pattern:finalPattern,bars:finalPattern.length,swing:style.swing||0,version:profile?(profile.dna?5:profile.legacy?3:4):2,sound,profile};
}
// Delay the offbeat eighth notes in swung styles; bar boundaries remain exact.
function stepOffset(track,step){return step+(step%4===2?(track.swing||0):0);}
function currentStep(track,elapsedSteps){if(elapsedSteps<0)return -1;const step=Math.floor(elapsedSteps+1e-7);return stepOffset(track,step)>elapsedSteps+1e-7?step-1:step;}
root.AhilinkoGenerator={normalize,hash,generate,instruments,stepOffset,currentStep,NAME_SOUND,UNRANKED_SOUND,validSound,soundFromData,soundProfile,dnaSound,rankTrend,ageBand,KIT_NAMES};
if(typeof module!=='undefined')module.exports=root.AhilinkoGenerator;
})(typeof window!=='undefined'?window:globalThis);
