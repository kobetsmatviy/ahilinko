/* RDAP registration date only. Never retain registrant/contact information. */
(function(root){
'use strict';
const KEY='ahilinko:domain-age:v1',TTL=7*86400000,MAX=100;
function parseRegistration(domain,data,now=Date.now()){
 if(!data||data.objectClassName!=='domain'||String(data.ldhName||data.unicodeName||'').toLowerCase()!==domain) return null;
 const dates=(Array.isArray(data.events)?data.events:[]).filter(e=>e?.eventAction==='registration'&&typeof e.eventDate==='string').map(e=>Date.parse(e.eventDate)).filter(t=>Number.isFinite(t)&&t>=Date.UTC(1980,0,1)&&t<=now);
 if(!dates.length)return null;
 return new Date(Math.min(...dates)).toISOString();
}
function createClient(options={}){
 const fetchImpl=options.fetchImpl??root.fetch?.bind(root),now=options.now??Date.now,timeout=options.timeoutMs??4500;
 const groups=options.bootstrap??root.AhilinkoRdapBootstrap??[],endpoints=new Map();
 for(const [suffixes,url] of groups)if(typeof url==='string'&&url.startsWith('https://'))for(const suffix of suffixes)endpoints.set(suffix,url);
 let storage=options.storage;try{if(storage===undefined)storage=root.localStorage;}catch{storage=null;}
 const records=new Map(),pending=new Map();
 const normalize=input=>root.AhilinkoGenerator.normalize(input);
 try{for(const entry of JSON.parse(storage?.getItem(KEY)||'[]').slice(-MAX)){
  if(entry?.status==='ok'&&typeof entry.domain==='string'&&typeof entry.matchedDomain==='string'&&Number.isFinite(Date.parse(entry.registeredAt))&&Number.isFinite(entry.savedAt)&&entry.savedAt<=now())records.set(entry.domain,entry);
 }}catch{}
 function peek(input){const domain=normalize(input),entry=records.get(domain);return entry&&now()-entry.savedAt<(entry.status==='ok'?TTL:60000)?{...entry,cache:true}:null;}
 function remember(result){const entry={...result,savedAt:now()};records.delete(result.domain);records.set(result.domain,entry);while(records.size>MAX)records.delete(records.keys().next().value);try{storage?.setItem(KEY,JSON.stringify([...records.values()].filter(e=>e.status==='ok')));}catch{}return entry;}
 async function request(domain){
  const cached=peek(domain);if(cached)return cached;
  const fail=reason=>remember({domain,status:'unavailable',reason});
  if(!root.AhilinkoDomainData.publicDomain(domain))return fail('non_public');
  const labels=domain.split('.'),base=endpoints.get(labels.at(-1));
  if(!base)return fail('unsupported');
  if(!fetchImpl)return fail('network');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   // Query exact hostname first. On an authoritative 404 only, try parent names within the same TLD.
   for(let i=0;i<Math.min(labels.length-1,5);i++){
    const matchedDomain=labels.slice(i).join('.');
    const response=await fetchImpl(base.replace(/\/$/,'')+'/domain/'+encodeURIComponent(matchedDomain),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/rdap+json, application/json'}});
    if(response.status===404)continue;
    if(!response.ok)return fail(response.status===429?'rate_limited':'network');
    const registeredAt=parseRegistration(matchedDomain,await response.json(),now());
    return registeredAt?remember({domain,matchedDomain,status:'ok',registeredAt}):fail('no_date');
   }
   return fail('not_found');
  }catch{return fail(controller.signal.aborted?'timeout':'network');}
  finally{clearTimeout(timer);}
 }
 function lookup(input){const domain=normalize(input);if(pending.has(domain))return pending.get(domain);const work=request(domain).finally(()=>pending.delete(domain));pending.set(domain,work);return work;}
 return {lookup,peek};
}
root.AhilinkoDomainAge={createClient,parseRegistration};
if(typeof module!=='undefined')module.exports=root.AhilinkoDomainAge;
})(typeof window!=='undefined'?window:globalThis);
