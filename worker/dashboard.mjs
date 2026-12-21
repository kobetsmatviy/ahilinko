// Standalone Cloudflare dashboard build. Generated from js/generator.js, js/game.js and worker/index.mjs.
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

// Shared generator and gameplay code: server computes scores from submitted input events.
const G=globalThis.AhilinkoGenerator,Game=globalThis.AhilinkoGame;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowedKind=new Set(['hat','snare','kick','crash']);
export function normalizePublicDomain(value){
 if(typeof value!=='string'||value.length>253)return null;
 try{const d=G.normalize(value);return d===value&&!/^(?:\d+\.){3}\d+$/.test(d)&&!/(?:^|\.)(?:local|localhost|internal|invalid|test|example|lan|home|onion)$/.test(d)?d:null;}catch{return null;}
}
export function replay(domain,events){
 if(!Array.isArray(events)||events.length>1500)return null;
 const game=new Game.MinuteChallenge(G.generate(domain).pattern);
 for(const e of events){
  if(!e||!allowedKind.has(e.kind)||!Number.isInteger(e.ms)||e.ms<0||e.ms>=60000)return null;
  const result=game.hit(e.kind,e.ms);if(result.ignored||game.finished)return null;
 }
 return game.finish();
}
export function locationFields(country,city){
 if(typeof country!=='string'||typeof city!=='string'||country.length>2||city.length>48)return null;
 country=country.toUpperCase();city=city.trim().normalize('NFC');
 if(country&&!/^[A-Z]{2}$/.test(country))return null;
 if(city&&!/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]{0,47}$/u.test(city))return null;
 return {country:country||null,city:city||null};
}
// Cloudflare-derived approximate geography; never store the raw IP, UA, or street.
export function playCountry(cf){const country=cf?.country;return typeof country==='string'&&/^[A-Z]{2}$/.test(country)&&!['XX','ZZ'].includes(country)?country:null;}
const MIN_GROUP=3;
const breakdownFields=['city','region','timezone','provider','device_type','os','browser','language'];
export function playDetails(req){
 const cf=req.cf||{},ua=(req.headers.get('User-Agent')||'').slice(0,512);
 const clean=value=>typeof value==='string'&&value.trim()?value.trim().slice(0,80):null;
 const tablet=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua);
 const device=ua?(tablet?'Tablet':/Mobile|iPhone|iPod/i.test(ua)?'Mobile':'Desktop'):null;
 const os=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/CrOS/i.test(ua)?'ChromeOS':/Macintosh|Mac OS/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':null;
 const browser=/Edg|EdgiOS/i.test(ua)?'Edge':/OPR|Opera/i.test(ua)?'Opera':/SamsungBrowser/i.test(ua)?'Samsung Internet':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':null;
 const language=(req.headers.get('Accept-Language')||'').match(/^[a-z]{2,3}(?=[-,;\s]|$)/i)?.[0].toLowerCase()||null;
 return [clean(cf.city),clean(cf.region),clean(cf.timezone),clean(cf.asOrganization),device,os,browser,language];
}
export const TOP_COUNTRIES_SQL=`WITH top AS (SELECT country,plays FROM country_plays ORDER BY plays DESC,country ASC LIMIT 10),
 cities AS (SELECT p.country,d.city,count(*) AS n,ROW_NUMBER() OVER(PARTITION BY p.country ORDER BY count(*) DESC,d.city) AS rn
 FROM top JOIN plays p ON p.country=top.country JOIN play_details d ON d.play_id=p.id WHERE d.city IS NOT NULL GROUP BY p.country,d.city HAVING count(DISTINCT p.device)>=3)
 SELECT top.country,top.plays,cities.city FROM top LEFT JOIN cities ON cities.country=top.country AND cities.rn=1 ORDER BY top.plays DESC,top.country ASC`;
function json(body,status,cors){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...cors}});}
export default {async fetch(req,env){
 const origin=req.headers.get('Origin'),allowed=String(env.ALLOWED_ORIGINS||'https://ahilinko.com,https://www.ahilinko.com,https://kobetsmatviy.github.io').split(',').map(x=>x.trim());
 const cors=origin&&allowed.includes(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}:{};
 const send=(body,status=200)=>json(body,status,cors);
 if(origin&&!allowed.includes(origin))return send({error:'origin'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const url=new URL(req.url),DB=env.DB;
 const now=Date.now();
 try{
  if(req.method==='GET'&&url.pathname==='/stats'){
   const results=await DB.batch([
    DB.prepare('SELECT domains,players,total_plays,countries FROM global_totals WHERE id=1'),
    DB.prepare('SELECT count(*) AS n FROM global_players WHERE last_play_at>=?').bind(now-300000),
    DB.prepare(TOP_COUNTRIES_SQL)
   ]);
   const totals=results[0].results[0];if(!totals)return send({error:'Stats not initialized'},503);
   return send({domains:totals.domains,players:totals.players,totalPlays:totals.total_plays,countries:totals.countries,activePlayers:results[1].results[0].n,topCountries:results[2].results});
  }
  if(req.method==='GET'&&url.pathname==='/country'){
   const code=playCountry({country:url.searchParams.get('code')});if(!code)return send({error:'country'},400);
   const summary=await DB.prepare(`SELECT count(DISTINCT p.device) AS players,count(DISTINCT p.domain) AS domains,count(*) AS plays,
    sum(CASE WHEN p.kind='listen' THEN 1 ELSE 0 END) AS listens,sum(CASE WHEN p.kind='challenge' THEN 1 ELSE 0 END) AS challenges,
    count(c.play_id) AS completed FROM plays p LEFT JOIN challenge_completions c ON c.play_id=p.id WHERE p.country=?`).bind(code).first();
   if(!summary||summary.players<MIN_GROUP)return send({available:false});
   const results=await DB.batch(breakdownFields.map(field=>DB.prepare(`SELECT d.${field} AS label,count(*) AS plays FROM plays p JOIN play_details d ON d.play_id=p.id
    WHERE p.country=? AND d.${field} IS NOT NULL GROUP BY d.${field} HAVING count(DISTINCT p.device)>=3 ORDER BY plays DESC,label LIMIT 3`).bind(code)));
   return send({available:true,...summary,breakdowns:Object.fromEntries(breakdownFields.map((field,i)=>[field,results[i].results]))});
  }
  if(req.method==='GET'&&url.pathname==='/domain'){
   const domain=normalizePublicDomain(url.searchParams.get('name'));if(!domain)return send({error:'domain'},400);
   const row=await DB.prepare('SELECT total_plays,unique_players FROM domains WHERE domain=?').bind(domain).first();
   if(!row)return send({rank:null,uniquePlayers:0,totalPlays:0,worldRecord:null,topPlayers:[]});
   const ranking=await DB.prepare('SELECT count(*)+1 AS rank FROM domains WHERE unique_players>?').bind(row.unique_players).first();
   const top=await DB.prepare('SELECT score,country,city FROM best_records WHERE domain=? ORDER BY score DESC,finished_at ASC LIMIT 5').bind(domain).all();
   return send({rank:ranking.rank,uniquePlayers:row.unique_players,totalPlays:row.total_plays,worldRecord:top.results[0]?.score??null,topPlayers:top.results});
  }
  if(req.method==='GET'&&url.pathname==='/discover'){
   const mode=url.searchParams.get('mode');
   const result=mode==='recent'?await DB.prepare('SELECT domain FROM domain_activity ORDER BY last_play_at DESC,domain ASC LIMIT 12').all():mode==='popular'?await DB.prepare('SELECT domain,total_plays AS plays FROM domains ORDER BY total_plays DESC,domain ASC LIMIT 12').all():mode==='new'?await DB.prepare('SELECT domain,created_at AS createdAt FROM domains ORDER BY created_at DESC,domain ASC LIMIT 12').all():mode==='trending'?await DB.prepare('SELECT domain FROM plays WHERE started_at>? GROUP BY domain ORDER BY count(DISTINCT device) DESC,count(*) DESC,domain ASC LIMIT 12').bind(now-7*86400000).all():null;
   return result?send({domains:result.results.map(r=>r.domain),...(['new','popular'].includes(mode)?{items:result.results}: {})}):send({error:'mode'},400);
  }
  if(req.method==='GET'&&url.pathname==='/catalog'){
   // Only domains with enough real recorded activity are eligible for static SEO pages.
   const rows=await DB.prepare('SELECT d.domain,d.total_plays,d.unique_players, (SELECT max(b.score) FROM best_records b WHERE b.domain=d.domain) AS world_record FROM domains d WHERE d.unique_players>=5 AND d.total_plays>=10 ORDER BY d.unique_players DESC,d.domain LIMIT 500').all();
   return send({domains:rows.results});
  }
  if(req.method!=='POST'||!['/start','/finish','/complete'].includes(url.pathname))return send({error:'not found'},404);
  if(!origin||!allowed.includes(origin))return send({error:'origin'},403);
  if(Number(req.headers.get('Content-Length')||0)>100000)return send({error:'body'},413);
  const raw=await req.text();if(raw.length>100000)return send({error:'body'},413);
  let data;try{data=JSON.parse(raw);}catch{return send({error:'json'},400);}
  if(!data||!UUID.test(data.device||'')||!UUID.test(data.id||''))return send({error:'id'},400);
  if(url.pathname==='/start'){
   const domain=normalizePublicDomain(data.domain);if(!domain||!['listen','challenge'].includes(data.kind))return send({error:'domain/kind'},400);
   const existing=await DB.prepare('SELECT id,device,domain,kind FROM plays WHERE id=?').bind(data.id).first();
   if(existing)return existing.device===data.device&&existing.domain===domain&&existing.kind===data.kind?send({id:data.id}):send({error:'conflict'},409);
   // Idempotency and a conservative per-device limit. Anonymous IDs cannot prove human identity.
   const recent=await DB.prepare('SELECT count(*) AS n FROM plays WHERE device=? AND started_at>?').bind(data.device,now-60000).first();
   if(recent.n>=20)return send({error:'rate limit'},429);
   await DB.batch([
    DB.prepare('INSERT OR IGNORE INTO plays(id,domain,device,kind,started_at,country) VALUES(?,?,?,?,?,?)').bind(data.id,domain,data.device,data.kind,now,playCountry(req.cf)),
    DB.prepare('INSERT OR IGNORE INTO play_details SELECT id,?,?,?,?,?,?,?,? FROM plays WHERE id=? AND device=? AND domain=? AND kind=?').bind(...playDetails(req),data.id,data.device,domain,data.kind)
   ]);
   const saved=await DB.prepare('SELECT device,domain,kind FROM plays WHERE id=?').bind(data.id).first();
   return saved?.device===data.device&&saved.domain===domain&&saved.kind===data.kind?send({id:data.id}):send({error:'conflict'},409);
  }
  const session=await DB.prepare('SELECT domain,device,kind,started_at FROM plays WHERE id=?').bind(data.id).first();
  if(!session||session.device!==data.device||session.kind!=='challenge')return send({error:'session'},404);
  if(url.pathname==='/complete'){
   const existing=await DB.prepare('SELECT play_id FROM challenge_completions WHERE play_id=?').bind(data.id).first();
   if(existing)return send({ok:true});
   if(now-session.started_at<55000||now-session.started_at>600000)return send({error:'round duration'},422);
   await DB.prepare('INSERT OR IGNORE INTO challenge_completions(play_id) VALUES(?)').bind(data.id).run();
   return send({ok:true});
  }
  const previous=await DB.prepare('SELECT score FROM results WHERE play_id=?').bind(data.id).first();if(previous)return send({ok:true,score:previous.score});
  if(now-session.started_at<55000||now-session.started_at>600000)return send({error:'round duration'},422);
  const region=locationFields(data.country||'',data.city||''),stats=replay(session.domain,data.events);
  if(!region||!stats)return send({error:'input'},422);
  await DB.prepare('INSERT OR IGNORE INTO results(play_id,domain,device,score,country,city,finished_at) VALUES(?,?,?,?,?,?,?)').bind(data.id,session.domain,data.device,stats.score,region.country,region.city,now).run();
  const result=await DB.prepare('SELECT score FROM results WHERE play_id=?').bind(data.id).first();
  return send({ok:true,score:result.score});
 }catch(error){return send({error:'Service unavailable'},503);}
}};
