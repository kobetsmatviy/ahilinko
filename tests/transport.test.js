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
const lookups=[];let resolveOld;
const dataClient={peek:()=>null,lookup:domain=>{lookups.push(domain);if(domain==='ahilinko.com')return new Promise(resolve=>{resolveOld=resolve;});return Promise.resolve({status:'ok',domain,matchedDomain:domain,latest:{pageRank:2,harmonicRank:3,period:'2026_nov'},indexPeriod:'2026_nov',history:[{pageRank:9,harmonicRank:10,period:'2025_dec'}]});}};
let timer;const context=vm.createContext({window:{AhilinkoGenerator:G,AhilinkoAudio:A,AhilinkoGame:Game,AhilinkoDomainData:{createClient:()=>dataClient}},document,URL,URLSearchParams,location:{href:'https://example.com/',search:''},history:{replaceState(){}},localStorage:{getItem:()=>null,setItem(){}},setTimeout:()=>0,clearTimeout(){},setInterval:fn=>(timer=fn,1),clearInterval:()=>{timer=null},requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/app.js'),'utf8'),context);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const submit=()=>el('domainForm').listeners.submit({preventDefault(){}});
const key=code=>events.keydown({code,target:{tagName:'BODY'},preventDefault(){}});
(async()=>{
 assert.equal(el('domainPlayText').textContent,'Play');assert.equal(lookups.length,0);assert.equal(el('discoverList').children.length,8);el('discoverRecent').listeners.click();assert.equal(el('discoverEmpty').hidden,false);
 submit();await flush();assert.equal(el('domainPlayText').textContent,'Pause');assert.ok(timer);assert.equal(el('discoverList').children.length,1);assert.equal(el('discoverList').children[0].children[1].textContent,'ahilinko.com');
 time=.3;timer();let before=canceled;submit();await flush();assert.equal(el('domainPlayText').textContent,'Play');assert.equal(el('listenText').textContent,'Resume');assert.equal(timer,null);assert.ok(canceled>before);
 submit();await flush();assert.ok(timer);assert.equal(el('domainPlayText').textContent,'Pause');
 key('KeyA');await flush();assert.equal(timer,null);assert.equal(el('listenText').textContent,'Listen');assert.equal(hits.at(-1)[0],'snare');
 el('play').listeners.click();await flush();assert.equal(el('playText').textContent,'Stop challenge');key('KeyW');await flush();assert.equal(el('playText').textContent,'Stop challenge');
 el('domain').value='google.com';submit();await flush();assert.equal(el('trackDomain').textContent,'google.com');assert.equal(el('domainPlayText').textContent,'Pause');assert.equal(el('pageRank').textContent,'#2');assert.equal(el('rankStats').hidden,false);assert.equal(el('rankHistoryList').children.length,2);assert.equal(el('discoverList').children[0].children[1].textContent,'google.com');resolveOld({status:'not_found'});await flush();assert.equal(el('pageRank').textContent,'#2');assert.equal(el('rankStats').hidden,false);
 drums.find(d=>d.dataset.instrument==='kick').listeners.pointerdown({button:0,pointerType:'mouse',preventDefault(){}});await flush();assert.equal(timer,null);assert.equal(hits.at(-1)[0],'kick');
 el('discoverRecommended').listeners.click();assert.equal(el('discoverList').children.length,8);el('discoverList').children[0].listeners.click();await flush();assert.equal(el('trackDomain').textContent,'github.com');el('randomDomain').listeners.click();await flush();assert.notEqual(el('trackDomain').textContent,'github.com');
 console.log('Transport tests passed: Play/Pause/Resume, manual key and pointer takeover, challenge isolation, domain switch.');
})().catch(e=>{console.error(e);process.exitCode=1});
