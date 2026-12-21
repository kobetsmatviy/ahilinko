const assert=require('node:assert/strict');
const G=require('../js/generator.js');
const {Challenge,buildTargets}=require('../js/game.js');
assert.equal(G.normalize('https://www.Example.com/path?q=1'),'example.com');
assert.equal(G.normalize('example.com.'),'example.com');
for(const bad of ['','invalid','http://user:pw@example.com','https://-bad.com','ftp://example.com'])assert.throws(()=>G.normalize(bad));
assert.deepEqual(G.generate('https://www.example.com/'),G.generate('example.com'));
const tracks=Array.from({length:100},(_,i)=>G.generate('site'+i+'.com'));
assert.ok(new Set(tracks.map(t=>JSON.stringify([t.bpm,t.pattern]))).size>75);
for(const t of tracks){assert.ok(t.bpm>=72&&t.bpm<=150);for(const hits of Object.values(t.pattern))assert.ok(hits.every(n=>Number.isInteger(n)&&n>=0&&n<16));}
const t=G.generate('ahilinko.com');const challenge=new Challenge(t.pattern,t.bpm);const targets=buildTargets(t.pattern,t.bpm);
for(const x of targets)assert.equal(challenge.hit(x.kind,x.time).label,'Perfect');
assert.equal(challenge.finish().accuracy,100);
assert.equal(challenge.stats().missed,0);
const missed=new Challenge(t.pattern,t.bpm);assert.equal(missed.finish().accuracy,0);assert.equal(missed.stats().missed,targets.length);
const extra=new Challenge(t.pattern,t.bpm);extra.hit('invalid',0);for(const x of targets)extra.hit(x.kind,x.time);assert.ok(extra.finish().accuracy<100);
console.log('Core tests passed: domain normalization, determinism, diversity, patterns, scoring.');
