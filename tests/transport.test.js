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
const lookups=[];let resolveOld;let initialResolved=false;
const ageClient={peek:()=>null,lookup:async domain=>({status:'ok',domain,matchedDomain:domain,registeredAt:'2020-10-29T11:15:17Z'})};
const dataClient={peek:()=>null,lookup:domain=>{lookups.push(domain);if(domain==='slow.example.com')return new Promise(resolve=>{resolveOld=resolve;});if(domain==='ahilinko.com')return initialResolved?Promise.resolve({status:'not_found'}):new Promise(resolve=>{resolveOld=resolve;});return Promise.resolve({status:'ok',domain,matchedDomain:domain,latest:{pageRank:2,harmonicRank:3,period:'2026_nov'},indexPeriod:'2026_nov',history:[{pageRank:9,harmonicRank:10,period:'2025_dec'}]});}};
let clipboard='';let timer;const context=vm.createContext({navigator:{clipboard:{writeText:async text=>{clipboard=text;}}},window:{isSecureContext:true,AhilinkoGenerator:G,AhilinkoAudio:A,AhilinkoGame:Game,AhilinkoDomainData:{createClient:()=>dataClient},AhilinkoDomainAge:{createClient:()=>ageClient}},document,URL,URLSearchParams,location:{href:'https://example.com/',search:''},history:{replaceState(){}},localStorage:{getItem:()=>null,setItem(){}},setTimeout:()=>0,clearTimeout(){},setInterval:fn=>(timer=fn,1),clearInterval:()=>{timer=null},requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8'),context);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const submit=()=>el('domainForm').listeners.submit({preventDefault(){}});
const key=code=>events.keydown({code,target:{tagName:'BODY'},preventDefault(){}});
(async()=>{
 assert.equal(el('domainPlayText').textContent,'Play');assert.equal(lookups.length,0);assert.equal(el('discoverList').children.length,8);el('discoverRecent').listeners.click();assert.equal(el('discoverEmpty').hidden,false);
 submit();await flush();assert.equal(el('domainPlayText').textContent,'Pause');assert.equal(timer,null);assert.equal(el('stageStatus').textContent,'Finding domain sound…');initialResolved=true;resolveOld({status:'not_found'});await flush();assert.ok(timer);assert.equal(el('pageRank').textContent,'Unranked');assert.equal(el('beatProfile').textContent,'DNA BEAT · UNRANKED');assert.equal(el('discoverList').children.length,1);assert.equal(el('discoverList').children[0].children[1].textContent,'ahilinko.com');
 time=.3;timer();let before=canceled;submit();await flush();assert.equal(el('domainPlayText').textContent,'Play');assert.equal(el('listenText').textContent,'Resume');assert.equal(timer,null);assert.ok(canceled>before);
 submit();await flush();assert.ok(timer);assert.equal(el('domainPlayText').textContent,'Pause');
 key('KeyA');await flush();assert.equal(timer,null);assert.equal(el('listenText').textContent,'Listen');assert.equal(hits.at(-1)[0],'snare');
 el('play').listeners.click();await flush();assert.equal(el('playText').textContent,'Stop challenge');key('KeyW');await flush();assert.equal(el('playText').textContent,'Stop challenge');
 el('domain').value='slow.example.com';submit();await flush();assert.equal(timer,null);
 el('domain').value='google.com';submit();await flush();assert.equal(el('trackDomain').textContent,'google.com');assert.equal(el('domainPlayText').textContent,'Pause');assert.equal(el('pageRank').textContent,'#2');assert.equal(el('rankStats').hidden,false);assert.equal(el('beatProfile').textContent,'DNA BEAT · HEAVY');assert.equal(el('useGraphBeat').hidden,true);assert.match(el('ageEffect').textContent,/Modern kit/);assert.equal(el('rankGrowth').textContent,'+77.8%');assert.match(el('growthEffect').textContent,/Growing/);await el('share').listeners.click();assert.equal(new URL(clipboard).searchParams.get('sound'),'dna-v1-3-m-g');assert.equal(el('rankHistoryList').children.length,2);assert.equal(el('discoverList').children[0].children[1].textContent,'google.com');resolveOld({status:'not_found'});await flush();assert.equal(el('pageRank').textContent,'#2');assert.equal(el('rankStats').hidden,false);
 drums.find(d=>d.dataset.instrument==='kick').listeners.pointerdown({button:0,pointerType:'mouse',preventDefault(){}});await flush();assert.equal(timer,null);assert.equal(hits.at(-1)[0],'kick');
 el('discoverRecommended').listeners.click();assert.equal(el('discoverList').children.length,8);el('discoverList').children[0].listeners.click();await flush();assert.equal(el('trackDomain').textContent,'github.com');el('randomDomain').listeners.click();await flush();assert.notEqual(el('trackDomain').textContent,'github.com');
 // A shared groove starts without waiting for the rank service and cannot be silently replaced.
 const shared=new URL('https://example.com/?domain=slow.example.com&sound=graph-v1-01&mode=guided-v2&score=100&acc=100');
 context.location.href=shared.href;context.location.search=shared.search;
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8'),context);
 assert.equal(el('beatProfile').textContent,'LEGACY BEAT · MINIMAL');assert.equal(el('incomingChallenge').hidden,false);
 submit();await flush();assert.ok(timer);resolveOld({status:'ok',domain:'slow.example.com',matchedDomain:'slow.example.com',latest:{pageRank:2,harmonicRank:3,period:'2026_nov'},indexPeriod:'2026_nov',history:[]});await flush();
 assert.equal(el('beatProfile').textContent,'LEGACY BEAT · MINIMAL');assert.equal(el('useGraphBeat').hidden,false);
 el('useGraphBeat').listeners.click();assert.equal(timer,null);assert.equal(el('beatProfile').textContent,'DNA BEAT · HEAVY');assert.equal(el('incomingChallenge').hidden,true);
 console.log('Transport tests passed: Play/Pause/Resume, manual key and pointer takeover, challenge isolation, domain switch.');
})().catch(e=>{console.error(e);process.exitCode=1});
