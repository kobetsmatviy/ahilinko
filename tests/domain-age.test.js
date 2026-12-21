'use strict';
const assert=require('node:assert/strict');
require('../js/generator.js');require('../js/domain-data.js');
const R=require('../js/domain-age.js');
const now=Date.UTC(2026,11,21),date='2020-10-29T11:15:17Z';
const response=d=>({objectClassName:'domain',ldhName:d.toUpperCase(),events:[{eventAction:'registration',eventDate:date},{eventAction:'expiration',eventDate:'2030-01-01T00:00:00Z'}],entities:[{private:'not retained'}]});
const calls=[],store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const options={bootstrap:[[['com'],'https://rdap.example.org/']],now:()=>now,storage,fetchImpl:async(url,opts)=>{
 calls.push(url);assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');const d=url.split('/').at(-1);
 if(d==='docs.eproves.com')return {status:404,ok:false};if(d==='error.com')return {status:503,ok:false};
 return {status:200,ok:true,json:async()=>response(d)};
}};
(async()=>{
 const c=R.createClient(options);const [a,b]=await Promise.all([c.lookup('eproves.com'),c.lookup('eproves.com')]);assert.deepEqual(a,b);assert.equal(calls.length,1);assert.equal(a.registeredAt,'2020-10-29T11:15:17.000Z');assert.equal(a.entities,undefined);
 assert.ok(!JSON.stringify([...store.values()]).includes('private'));assert.equal((await c.lookup('eproves.com')).cache,true);
 assert.equal((await R.createClient(options).lookup('eproves.com')).cache,true);assert.equal(calls.length,1);
 const sub=await c.lookup('docs.eproves.com');assert.equal(sub.matchedDomain,'eproves.com');assert.equal(calls.length,3);
 assert.equal((await c.lookup('whatsuits.me')).reason,'unsupported');assert.equal((await c.lookup('private.local')).reason,'non_public');assert.equal(calls.length,3);
 assert.equal((await c.lookup('error.com')).reason,'network');
 assert.equal(R.parseRegistration('example.com',response('another.com'),now),null);assert.equal(R.parseRegistration('example.com',{...response('example.com'),events:[{eventAction:'registration',eventDate:'2099-01-01'}]},now),null);
 const slow=R.createClient({...options,storage:null,timeoutMs:5,fetchImpl:(u,o)=>new Promise((a,b)=>o.signal.addEventListener('abort',()=>b(Error('abort'))))});assert.equal((await slow.lookup('slow.com')).reason,'timeout');
 console.log('RDAP tests passed: registry routing, dates, deduplication, cache, subdomain, unsupported/error/timeout and no private fields.');
})().catch(e=>{console.error(e);process.exitCode=1;});
