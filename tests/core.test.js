const assert=require('node:assert/strict');
const G=require('../js/generator.js');
const {Challenge,GuidedChallenge,buildTargets}=require('../js/game.js');
assert.equal(G.normalize('https://www.Example.com/path?q=1'),'example.com');
assert.equal(G.normalize('example.com.'),'example.com');
for(const bad of ['','invalid','http://user:pw@example.com','https://-bad.com','ftp://example.com'])assert.throws(()=>G.normalize(bad));
assert.deepEqual(G.generate('https://www.example.com/'),G.generate('example.com'));
const tracks=Array.from({length:500},(_,i)=>G.generate('site'+i+'.com'));
assert.ok(new Set(tracks.map(t=>JSON.stringify([t.bpm,t.pattern]))).size>450);
assert.deepEqual([...new Set(tracks.map(t=>t.style))].sort(),['Breakbeat','Disco','Funk','Hip-hop','Jazz','Metal','Punk','Rock']);
for(const t of tracks){
 assert.ok(t.bpm>=72&&t.bpm<=190);assert.equal(t.pattern.length,4);assert.equal(t.bars,4);assert.ok(t.pattern[3].snare.some(n=>n>=13));assert.notDeepEqual(t.pattern[0],t.pattern[3]);
 for(const bar of t.pattern){assert.deepEqual(Object.keys(bar),G.instruments);for(const hits of Object.values(bar)){assert.ok(hits.every(n=>Number.isInteger(n)&&n>=0&&n<16));assert.deepEqual(hits,[...new Set(hits)].sort((a,b)=>a-b));}}
 for(let i=0;i<64;i++){assert.ok(G.stepOffset(t,i)<G.stepOffset(t,i+1));assert.equal(G.currentStep(t,G.stepOffset(t,i)+.00001),i);}
 assert.equal(G.stepOffset(t,64),64);assert.equal(G.currentStep(t,-.1),-1);
 const game=new GuidedChallenge(t.pattern);assert.equal(game.barCount,4);const total=t.pattern.reduce((sum,bar)=>sum+Object.values(bar).reduce((n,hits)=>n+hits.length,0),0);assert.equal(game.targets.length,total);
 const seen=new Set();while(!game.finished){seen.add(game.current().bar);for(const kind of game.pending())assert.equal(game.hit(kind).correct,true);}
 assert.deepEqual([...seen],[0,1,2,3]);assert.equal(game.stats().accuracy,100);assert.equal(game.stats().hitCount,total);
}
const t=G.generate('ahilinko.com');const challenge=new Challenge(t.pattern,t.bpm);const targets=buildTargets(t.pattern,t.bpm);
for(const x of targets)assert.equal(challenge.hit(x.kind,x.time).label,'Perfect');
assert.equal(challenge.finish().accuracy,100);
assert.equal(challenge.stats().missed,0);
const missed=new Challenge(t.pattern,t.bpm);assert.equal(missed.finish().accuracy,0);assert.equal(missed.stats().missed,targets.length);
const extra=new Challenge(t.pattern,t.bpm);extra.hit('invalid',0);for(const x of targets)extra.hit(x.kind,x.time);assert.ok(extra.finish().accuracy<100);
const guided=new GuidedChallenge({hat:[0,4],kick:[0],snare:[4],crash:[]},2);
assert.deepEqual(guided.pending(),['hat','kick']);
assert.equal(guided.hit('snare').correct,false);
assert.equal(guided.position,0);
assert.equal(guided.hit('kick').correct,true);
assert.equal(guided.position,0);
assert.equal(guided.hit('kick').correct,false);
assert.deepEqual(guided.pending(),['hat']);
guided.hit('hat');
assert.equal(guided.current().step,4);
assert.deepEqual(guided.pending(),['hat','snare']);
while(!guided.finished){for(const kind of guided.pending())guided.hit(kind);}
assert.equal(guided.stats().hitCount,8);
assert.equal(guided.stats().extra,2);
assert.equal(guided.stats().accuracy,80);
assert.equal(guided.hit('hat').correct,false);
const every=new GuidedChallenge(t.pattern);while(!every.finished)for(const kind of every.pending())every.hit(kind);
assert.equal(every.stats().accuracy,100);
console.log('Core tests passed: domain normalization, determinism, diversity, patterns, timed and guided scoring.');

// Current profiles use one PageRank band; legacy shared links remain reproducible.
const graph=(p,h)=>({status:'ok',latest:{pageRank:p,harmonicRank:h}});
assert.equal(G.soundFromData(graph(100000,10000000)),'pr-v1-3');
assert.equal(G.soundFromData(graph(100001,10000001)),'pr-v1-2');
assert.equal(G.soundFromData(graph(0,1)),G.NAME_SOUND);
assert.equal(G.soundFromData({status:'not_found'}),G.UNRANKED_SOUND);
assert.equal(G.soundFromData({status:'ok',latest:{pageRank:123}}),'pr-v1-3');
assert.equal(G.soundFromData(graph(100000,1)),G.soundFromData(graph(100000,99999999)));
for(const data of [null,{status:'unavailable'}])assert.equal(G.soundFromData(data),G.NAME_SOUND);
assert.equal(G.validSound('graph-v1-99'),false);
assert.deepEqual(G.generate('example.com','invalid'),G.generate('example.com'));
const count=t=>t.pattern.reduce((n,b)=>n+Object.values(b).reduce((m,notes)=>m+notes.length,0),0);
for(const name of ['google.com','ahrefs.com','eproves.com','drummersurvival.com',...tracks.slice(0,100).map(t=>t.domain)]){
 const minimal=G.generate(name,'pr-v1-0'),heavy=G.generate(name,'pr-v1-3'),unranked=G.generate(name,G.UNRANKED_SOUND);
 assert.ok(count(unranked)<count(minimal));assert.deepEqual(unranked,G.generate(name,G.UNRANKED_SOUND));
 for(let n=0;n<3;n++)assert.ok(count(G.generate(name,'pr-v1-'+(n+1)))>=count(G.generate(name,'pr-v1-'+n)));
 assert.ok(count(heavy)>count(minimal)+20);assert.ok(heavy.bpm>=minimal.bpm);assert.equal(heavy.style,minimal.style);
 for(let power=0;power<4;power++)for(let texture=0;texture<4;texture++){
  const sound='graph-v1-'+power+texture,t=G.generate(name,sound);
  assert.deepEqual(t,G.generate(name,sound));assert.ok(t.bpm>=72&&t.bpm<=190);
  for(const b of t.pattern){assert.ok(b.kick.includes(0));assert.ok(b.snare.includes(4)&&b.snare.includes(12));for(const notes of Object.values(b)){assert.ok(notes.every(n=>Number.isInteger(n)&&n>=0&&n<16));assert.deepEqual(notes,[...new Set(notes)].sort((a,b)=>a-b));}}
  assert.ok(t.pattern[3].snare.includes(15));
  if(power<3)assert.ok(count(G.generate(name,'graph-v1-'+(power+1)+texture))>=count(t));
  if(texture<3)assert.ok(count(G.generate(name,'graph-v1-'+power+(texture+1)))>=count(t));
 }
}
console.log('Graph music tests passed: four PageRank tiers, sparse unranked domains, exact legacy profiles, monotonic rhythm density and error fallback.');

const rankData={status:'ok',latest:{period:'2026_nov',pageRank:1432334},history:[{period:'2026_oct',pageRank:2027528},{period:'2026_nov',pageRank:1432334}]};
const ageData={status:'ok',registeredAt:'2020-10-29T11:15:17Z'};
assert.equal(G.dnaSound(rankData,ageData),'dna-v1-1-m-g');
assert.equal(G.dnaSound({status:'not_found'},ageData),'dna-v1-u-m-n');
assert.equal(G.dnaSound(null,null),G.NAME_SOUND);
assert.equal(G.dnaSound(null,ageData),'dna-v1-n-m-n');
assert.equal(G.rankTrend(rankData).change.toFixed(1),'29.4');
assert.equal(G.rankTrend({status:'ok',latest:{period:'2026_nov',pageRank:150},history:[{period:'2026_oct',pageRank:100}]}).band,'d');
for(const [y,kit] of [[1997,'v'],[2006,'c'],[2016,'i'],[2026,'m']])assert.equal(G.ageBand({status:'ok',registeredAt:y+'-01-01T00:00:00Z'}),kit);
for(const kit of ['v','c','i','m','n']){
 const song=G.generate('eproves.com','dna-v1-1-'+kit+'-g'),steady=G.generate('eproves.com','dna-v1-1-'+kit+'-s');
 assert.deepEqual(song.pattern,steady.pattern);assert.equal(song.bpm-steady.bpm,song.profile.appliedTrend);assert.ok(song.profile.appliedTrend>0);assert.equal(song.profile.kit,kit);assert.deepEqual(song,G.generate('eproves.com',song.sound));
}
assert.equal(G.validSound('dna-v1-9-m-g'),false);assert.equal(G.validSound('dna-v1-1-z-g'),false);
console.log('DNA tests passed: age era, actual rank growth, bounded BPM, independent rhythm and versioned shares.');
