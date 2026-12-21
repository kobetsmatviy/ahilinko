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
const styles=[
{name:'Rock',min:92,max:142,hat:[0,2,4,6,8,10,12,14],kick:[[0,8],[0,6,8,10],[0,3,8,14],[0,7,8,11]],snare:[4,12]},
{name:'Funk',min:88,max:128,hat:[0,2,3,4,6,8,10,11,12,14,15],kick:[[0,3,6,10],[0,6,8,11],[0,2,7,10,14],[0,3,8,10,15]],snare:[4,12]},
{name:'Disco',min:112,max:138,hat:[0,2,4,6,8,10,12,14],kick:[[0,4,8,12],[0,4,8,12,14]],snare:[4,12]},
{name:'Hip-hop',min:72,max:108,hat:[0,2,4,6,8,10,12,14],kick:[[0,5,8,11],[0,3,10],[0,6,8,14],[0,3,7,10]],snare:[4,12]},
{name:'Half-time',min:96,max:148,hat:[0,2,4,6,8,10,12,14],kick:[[0,6,12],[0,3,11],[0,4,7,14],[0,5,10,15]],snare:[8]},
{name:'Breakbeat',min:105,max:150,hat:[0,2,4,6,8,10,12,14],kick:[[0,5,10],[0,3,8,11],[0,6,10,14],[0,2,7,11]],snare:[4,12]}
];
function generate(value){
 const domain=normalize(value),seed=hash(domain),random=rng(seed);
 const style=styles[Math.floor(random()*styles.length)],bpm=style.min+Math.floor(random()*(style.max-style.min+1));
 const pattern={hat:[...style.hat],snare:[...style.snare],kick:[...style.kick[Math.floor(random()*style.kick.length)]],crash:random()>.6?[0]:[]};
 if(random()>.55)pattern.hat.push([1,5,9,13][Math.floor(random()*4)]);
 if(random()>.75)pattern.snare.push([7,15][Math.floor(random()*2)]);
 for(const key of instruments)pattern[key]=[...new Set(pattern[key])].sort((a,b)=>a-b);
 return {domain,seed,bpm,style:style.name,pattern};
}
root.AhilinkoGenerator={normalize,hash,generate,instruments};
if(typeof module!=='undefined')module.exports=root.AhilinkoGenerator;
})(typeof window!=='undefined'?window:globalThis);
