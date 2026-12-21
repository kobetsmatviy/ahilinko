import assert from 'node:assert/strict';
import {normalizePublicDomain,replay,locationFields} from '../worker/index.mjs';
import '../js/game.js';
import '../js/generator.js';
const domain='google.com',Game=globalThis.AhilinkoGame,G=globalThis.AhilinkoGenerator;
assert.equal(normalizePublicDomain(domain),domain);
for(const x of ['foo.local','https://google.com','127.0.0.1','../x.com','foo.test'])assert.equal(normalizePublicDomain(x),null);
const g=new Game.MinuteChallenge(G.generate(domain).pattern);
let time=0;
const cycles=g.groups.length*3;
for(let i=0;i<cycles;i++)for(const kind of g.pending()){time+=30;assert.equal(g.hit(kind,time).correct,true);}
const wrong=['hat','crash','snare','kick'].find(k=>!g.pending().includes(k));
time+=30;g.hit(wrong,time);const stats=g.finish();
assert.equal(stats.score,stats.hitCount-1);assert.deepEqual(replay(domain,g.events),stats);
assert.equal(replay(domain,[{kind:'kick',ms:60000}]),null);assert.equal(replay(domain,[{kind:'kick',ms:100},{kind:'kick',ms:110}]),null);
assert.equal(replay(domain,[{kind:'kick',ms:200},{kind:'hat',ms:100}]),null);
assert.deepEqual(locationFields('UA','Київ'),{country:'UA',city:'Київ'});assert.equal(locationFields('UA','<script>'),null);
console.log('Worker replay and validation passed.');
