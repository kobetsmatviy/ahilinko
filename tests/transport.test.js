'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const G=require('../js/generator.js'),Game=require('../js/game.js');
class El{
 constructor(){this.children=[];this.dataset={};this.attrs={};this.listeners={};this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};this.value='';this.textContent='';}
 addEventListener(k,fn){this.listeners[k]=fn;}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 blur(){}
}
const elements=new Map();const el=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id);};
const barButtons=Array.from({length:4},(_,bar)=>Object.assign(new El(),{dataset:{bar:String(bar)}}));
const drums=G.instruments.map(instrument=>Object.assign(new El(),{dataset:{instrument}}));
const events={};const document={getElementById:el,createElement:()=>new El(),createTextNode:t=>t,querySelectorAll:s=>s==='[data-bar]'?barButtons:s==='.drum'?drums:[],querySelector:()=>null,addEventListener:(k,fn)=>events[k]=fn};
let time=0,canceled=0;const hits=[];
const A={ready:async()=>{},sampleStatus:()=>({kick:1,snare:3,hat:1,crash:2}),now:()=>time,cancelAuto:()=>canceled++,humanize:()=>({velocity:1}),hit:(...args)=>hits.push(args)};
const Stats=require('../js/stats.js'),memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
const stats=Stats.createClient({storage,apiBase:'',uuid:()=> '12345678-1234-1234-1234-123456789012'});
let clipboard='',timer;
const context=vm.createContext({navigator:{clipboard:{writeText:async text=>{clipboard=text;}}},window:{isSecureContext:true,AhilinkoGenerator:G,AhilinkoAudio:A,AhilinkoGame:Game,AhilinkoStats:{createClient:()=>stats}},document,URL,URLSearchParams,location:{href:'https://example.com/',search:''},history:{replaceState(){}},localStorage:storage,setTimeout:()=>0,clearTimeout(){},setInterval:fn=>(timer=fn,1),clearInterval:()=>{timer=null},requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8'),context);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const submit=()=>el('domainForm').listeners.submit({preventDefault(){}});
const key=code=>events.keydown({code,target:{tagName:'BODY'},preventDefault(){}});
(async()=>{
 assert.equal(el('domainPlayText').textContent,'Play');assert.equal(el('discoverList').children.length,8);assert.equal(el('totalDomains').textContent,'—');assert.equal(el('discoverTrending').hidden,true);
 el('discoverRecent').listeners.click();assert.equal(el('discoverEmpty').hidden,false);
 submit();await flush();assert.equal(el('domainPlayText').textContent,'Pause');assert.ok(timer);assert.equal(stats.local('ahilinko.com').plays,1);
 time=.3;timer();const before=canceled;submit();await flush();assert.equal(el('listenText').textContent,'Resume');assert.equal(timer,null);assert.ok(canceled>before);
 submit();await flush();assert.ok(timer);assert.equal(stats.local('ahilinko.com').plays,1);
 key('KeyA');await flush();assert.equal(timer,null);assert.equal(el('listenText').textContent,'Listen');assert.equal(hits.at(-1)[0],'snare');
 el('play').listeners.click();await flush();assert.equal(el('playText').textContent,'Stop challenge');assert.equal(el('best').textContent,'60s');assert.equal(stats.local('ahilinko.com').plays,2);
 const first=new Game.MinuteChallenge(G.generate('ahilinko.com').pattern).pending(),codes={hat:'KeyW',kick:'Space',crash:'KeyD',snare:'KeyA'};
 for(const kind of first){time+=.1;key(codes[kind]);await flush();}
 assert.equal(Number(el('score').textContent),first.length);time+=61;timer();await flush();assert.equal(timer,null);assert.equal(el('playText').textContent,'60s Challenge');assert.equal(stats.local('ahilinko.com').best,first.length);assert.match(el('result').textContent,/Your best for this domain/);
 await el('share').listeners.click();assert.equal(new URL(clipboard).searchParams.get('mode'),'minute-v1');assert.equal(new URL(clipboard).searchParams.get('score'),String(first.length));
 el('domain').value='google.com';submit();await flush();assert.equal(el('trackDomain').textContent,'google.com');assert.equal(el('styleName').textContent,G.generate('google.com').style.toUpperCase());assert.equal(el('uniquePlayers').textContent,'—');assert.equal(el('totalDomains').textContent,'—');
 drums.find(d=>d.dataset.instrument==='kick').listeners.pointerdown({button:0,pointerType:'mouse',preventDefault(){}});await flush();assert.equal(timer,null);assert.equal(hits.at(-1)[0],'kick');
 el('play').listeners.click();await flush();el('domain').value='eproves.com';submit();await flush();assert.equal(stats.local('google.com').best,null);
 el('discoverRecommended').listeners.click();assert.equal(el('discoverList').children.length,8);el('discoverList').children[0].listeners.click();await flush();assert.equal(el('trackDomain').textContent,'github.com');
 // Online panel: a single global snapshot must survive domain changes.
 const globalSnapshot={domains:12,players:8,totalPlays:43,countries:2,activePlayers:3,topCountries:[{country:'UA',plays:30},{country:'US',plays:13}]};
 let reads=0;const online={...stats,enabled:true,global:async()=>{reads++;return globalSnapshot;},discover:async()=>({domains:['google.com']})};
 context.window.AhilinkoStats={createClient:()=>online};
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8'),context);await flush();
 assert.equal(el('totalDomains').textContent,'12');assert.equal(el('uniquePlayers').textContent,'8');
 assert.equal(el('totalPlays').textContent,'43');assert.equal(el('totalCountries').textContent,'2');assert.equal(el('activePlayers').textContent,'3');
 assert.equal(el('topCountries').children.length,2);assert.equal(el('topCountries').children[0].children[0].children[2].textContent,'30');
 el('domain').value='eproves.com';submit();await flush();assert.equal(el('trackDomain').textContent,'eproves.com');
 assert.equal(el('totalDomains').textContent,'12');assert.equal(el('uniquePlayers').textContent,'8');assert.ok(reads>=2);
 console.log('Transport tests passed: pause/resume, manual input, timed challenge, local best, domain switch, share, no fake totals.');
})().catch(e=>{console.error(e);process.exitCode=1});
