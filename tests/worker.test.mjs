import assert from 'node:assert/strict';
import {normalizePublicDomain,replay,locationFields,playCountry} from '../worker/index.mjs';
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

assert.equal(playCountry({country:'UA'}),'UA');for(const c of [null,{}, {country:'XX'},{country:'T1'},{country:'ZZ'},{country:'usa'}])assert.equal(playCountry(c),null);
const worker=(await import('../worker/index.mjs')).default;
const mockDB={prepare(sql){return {sql,bind(...args){this.args=args;return this;}};},async batch(stmts){
 assert.equal(stmts.length,3);assert.match(stmts[1].sql,/last_play_at/);assert.ok(Number.isFinite(stmts[1].args[0]));assert.match(stmts[2].sql,/LIMIT 10/);
 return [{results:[{domains:2,players:3,total_plays:7,countries:2}]},{results:[{n:1}]},{results:[{device:'one',country:'UA',plays:4,domains:2},{device:'two',country:'US',plays:3,domains:1}]}];
}};
const response=await worker.fetch(new Request('https://worker.example.com/stats'),{DB:mockDB});
assert.equal(response.status,200);
assert.deepEqual(await response.json(),{domains:2,players:3,totalPlays:7,countries:2,activePlayers:1,topPlayers:[{country:'UA',plays:4,domains:2,isSelf:false,details:{}},{country:'US',plays:3,domains:1,isSelf:false,details:{}}]});
console.log('Global stats API response passed.');

for(const [mode,expected] of [['recent','last_play_at DESC'],['popular','total_plays DESC'],['new','created_at DESC']]){
 const DB={prepare(sql){assert.ok(sql.includes(expected));return {async all(){return {results:[{domain:'google.com',...(mode==='popular'?{plays:42}:mode==='new'?{createdAt:123}:{})}]};}};}};
 const r=await worker.fetch(new Request('https://worker.example.com/discover?mode='+mode),{DB});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{domains:['google.com'],...(mode==='popular'?{items:[{domain:'google.com',plays:42}]}:mode==='new'?{items:[{domain:'google.com',createdAt:123}]}:{})});
}
console.log('Discovery API modes passed.');

const {playDetails}=await import('../worker/index.mjs');
const sample=new Request('https://example.com/',{headers:{'User-Agent':'Mozilla/5.0 (Linux; Android 13) Mobile Chrome/120','Accept-Language':'uk-UA,en;q=0.8'}});
Object.defineProperty(sample,'cf',{value:{city:'Kyiv',region:'Kyiv',timezone:'Europe/Kyiv',asOrganization:'Example Network'}});
assert.deepEqual(playDetails(sample),['Kyiv','Kyiv','Europe/Kyiv','Example Network','Mobile','Android','Chrome','uk']);
const ownID='12345678-1234-1234-1234-123456789012';
const selfDB={prepare(sql){return {sql,bind(...args){this.args=args;return this;},async first(){assert.equal(this.args[0],ownID);return {device_type:'Desktop',provider:'Example Network'};}};},async batch(){
 return [{results:[{domains:2,players:2,total_plays:3,countries:1}]},{results:[{n:2}]},{results:[{device:ownID,country:'UA',plays:2,provider:'Example Network',device_type:'Desktop'},{device:'other',country:'UA',plays:1,provider:'Other Network',device_type:'Mobile'}]}];
}};
const own=await worker.fetch(new Request('https://worker.example.com/stats',{method:'POST',headers:{Origin:'https://kobetsmatviy.github.io','Content-Type':'application/json'},body:JSON.stringify({device:ownID})}),{DB:selfDB});
const result=await own.json();assert.equal(result.topPlayers[0].isSelf,true);assert.equal(result.topPlayers[0].details.provider,'Example Network');assert.equal(result.topPlayers[1].isSelf,false);assert.equal(result.topPlayers[1].details.provider,'Other Network');assert.ok(!JSON.stringify(result).includes(ownID));
const publicStats=await worker.fetch(new Request('https://worker.example.com/stats'),{DB:selfDB});assert.ok((await publicStats.json()).topPlayers.every(p=>!p.isSelf&&p.details&&!p.device));
console.log('Per-player coarse metadata and anonymous leaderboard passed.');

for(const row of [{domain:'older-example.com'},null]){
 const DB={prepare(sql){assert.equal(sql,'SELECT domain FROM domains ORDER BY RANDOM() LIMIT 1');return {async first(){return row;}};}};
 const r=await worker.fetch(new Request('https://worker.example.com/random'),{DB});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{domain:row?.domain??null});
}
console.log('Random domain API selects from full history and handles empty database.');
