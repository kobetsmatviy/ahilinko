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

const drums=G.instruments.map(instrument=>Object.assign(new El(),{dataset:{instrument}}));
const events={};const document={getElementById:el,createElement:()=>new El(),createTextNode:t=>t,querySelectorAll:s=>s==='.drum'?drums:[],querySelector:()=>null,addEventListener:(k,fn)=>events[k]=fn};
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
 assert.equal(el('domainPlayText').textContent,'Listen');assert.equal(el('discoverList').children.length,0);assert.equal(el('totalDomains').textContent,'—');assert.equal(el('discoverNew').attrs['aria-pressed'],'true');assert.equal(el('barLabel').textContent,'BAR 1');const activeCells=el('steps').children.filter(x=>typeof x.className==='string'&&x.className.split(' ').includes('on'));assert.ok(activeCells.length);assert.ok(activeCells.every(x=>['W','A','D','SPACE'].includes(x.children[0]?.textContent)));
 el('discoverNew').listeners.click();assert.equal(el('discoverEmpty').hidden,false);
 submit();await flush();assert.equal(el('domainPlayText').textContent,'Pause');assert.ok(timer);assert.equal(stats.local('ahilinko.com').plays,1);
 const firstSeen=stats.local('ahilinko.com').firstSeen;assert.ok(firstSeen>0);time=.3;timer();const before=canceled;submit();await flush();assert.equal(el('domainPlayText').textContent,'Listen');assert.equal(timer,null);assert.ok(canceled>before);
 submit();await flush();assert.ok(timer);assert.equal(stats.local('ahilinko.com').plays,1);
 key('KeyA');await flush();assert.equal(timer,null);assert.equal(el('domainPlayText').textContent,'Listen');assert.equal(hits.at(-1)[0],'snare');
 el('play').listeners.click();await flush();assert.equal(el('playText').textContent,'Stop');assert.equal(el('best').textContent,'60s');assert.equal(stats.local('ahilinko.com').plays,2);assert.equal(stats.local('ahilinko.com').firstSeen,firstSeen);
 const reference=new Game.MinuteChallenge(G.generate('ahilinko.com').pattern),codes={hat:'KeyW',kick:'Space',crash:'KeyD',snare:'KeyA'};
 let points=0;while(reference.current().bar===0){for(const kind of reference.pending()){time+=.1;key(codes[kind]);await flush();reference.hit(kind,points*100);points++;}}
 assert.equal(el('barLabel').textContent,'BAR 2');assert.equal(Number(el('score').textContent),points);time+=61;timer();await flush();assert.equal(timer,null);assert.equal(el('playText').textContent,'Play');assert.equal(stats.local('ahilinko.com').best,points);assert.match(el('result').textContent,/Your best for this domain/);
 assert.equal(el('share').listeners.click,undefined);assert.equal(el('listen').listeners.click,undefined);
 el('domain').value='google.com';submit();await flush();assert.equal(el('trackDomain').textContent,'google.com');assert.equal(el('styleName').textContent,G.generate('google.com').style.toUpperCase());assert.equal(el('uniquePlayers').textContent,'—');assert.equal(el('totalDomains').textContent,'—');
 drums.find(d=>d.dataset.instrument==='kick').listeners.pointerdown({button:0,pointerType:'mouse',preventDefault(){}});await flush();assert.equal(timer,null);assert.equal(hits.at(-1)[0],'kick');
 el('play').listeners.click();await flush();el('domain').value='eproves.com';submit();await flush();assert.equal(stats.local('google.com').best,null);
 el('discoverPopular').listeners.click();assert.equal(el('discoverList').children.length,3);assert.equal(el('discoverList').children[0].children[1].textContent,'ahilinko.com');el('discoverList').children[0].listeners.click();await flush();assert.equal(el('trackDomain').textContent,'ahilinko.com');assert.equal(el('discoverPopular').attrs['aria-pressed'],'true');
 // Online panel: a single global snapshot must survive domain changes.
 const globalSnapshot={domains:12,players:8,totalPlays:43,countries:2,activePlayers:3,topPlayers:[{country:'UA',plays:30,domains:4,listens:25,challenges:5,completed:2},{country:'US',plays:13,domains:3,listens:10,challenges:3,completed:1}]};
 let reads=0,randomReads=0;const online={...stats,enabled:true,random:async()=>{randomReads++;return {domain:'github.com'};},global:async()=>{reads++;return globalSnapshot;},discover:async mode=>({items:mode==='popular'?[{domain:'ahilinko.com',plays:42}]:[{domain:'google.com',createdAt:Date.now()-7200000}]})};
 context.window.AhilinkoStats={createClient:()=>online};
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8'),context);await flush();
 assert.equal(el('domain').value,'github.com');assert.equal(el('trackDomain').textContent,'github.com');assert.equal(stats.local('github.com').plays,0);assert.equal(randomReads,1);
 assert.equal(el('totalDomains').textContent,'12');assert.equal(el('uniquePlayers').textContent,'8');
 assert.equal(el('totalPlays').textContent,'43');assert.equal(el('discoverList').children[0].children[2].textContent,'2h ago');
 assert.equal(el('topCountries').children.length,2);assert.equal(el('topCountries').children[0].children[0].children[1].src,'https://flagcdn.com/w40/ua.png');assert.equal(el('topCountries').children[0].children[0].children[2].textContent,'Ukraine');assert.equal(el('topCountries').children[0].children[0].children[3].textContent,'30');el('topCountries').children[0].children[0].listeners.focus();const tips=el('topCountries').children[0].children[2];assert.equal(tips.children.length,4);assert.equal(tips.children[0].children[1].textContent,'4');
 el('domain').value='eproves.com';submit();await flush();assert.equal(el('trackDomain').textContent,'eproves.com');
 assert.equal(el('totalDomains').textContent,'12');assert.equal(el('uniquePlayers').textContent,'8');assert.ok(reads>=2);await el('discoverPopular').listeners.click();await flush();assert.equal(el('discoverList').children[0].children[1].textContent,'ahilinko.com');assert.equal(el('discoverList').children[0].children[2].textContent,'42 plays');
 const appSource=fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8');
 context.location.search='?domain=google.com';vm.runInContext(appSource,context);await flush();
 assert.equal(el('domain').value,'google.com');assert.equal(randomReads,1);
 context.location.search='';let resolveRandom;online.random=()=>new Promise(resolve=>{resolveRandom=resolve;});
 vm.runInContext(appSource,context);el('domain').value='example.com';el('domain').listeners.input();resolveRandom({domain:'github.com'});await flush();
 assert.equal(el('domain').value,'example.com');assert.equal(el('trackDomain').textContent,'ahilinko.com');
 online.random=async()=>({domain:null});vm.runInContext(appSource,context);await flush();assert.equal(el('domain').value,'ahilinko.com');
 console.log('Transport tests passed: pause/resume, manual input, timed challenge, local best, domain switch, share, no fake totals.');
})().catch(e=>{console.error(e);process.exitCode=1});
