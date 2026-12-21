/* Domain research adapter; independent of the audio engine and any future page database. */
(function(root){
'use strict';
const SOURCE='Common Crawl web graph, via webgraph.metehan.ai';
const ENDPOINT='https://webgraph.metehan.ai/api/check';
const CACHE_KEY='ahilinko:domain-data:v1';
const TTL=24*60*60*1000, ERROR_TTL=60000, MAX_CACHE=100;
const validRank=n=>Number.isSafeInteger(n)&&n>0;
const validPeriod=p=>typeof p==='string'&&/^\d{4}_[a-z]{3,6}$/.test(p);
function normalizeDomain(input){
 const G=root.AhilinkoGenerator||(typeof require==='function'?require('./generator.js'):null);
 return G.normalize(input);
}
function publicDomain(domain){
 return !/^\d+(?:\.\d+){3}$/.test(domain)&&!/(?:^|\.)(?:local|localhost|internal|invalid|test|example|lan|home|onion)$/.test(domain);
}
function point(period,value){
 if(!validPeriod(period)||!value||!validRank(value.pr_rank)||!validRank(value.hc_rank))return null;
 return {period,pageRank:value.pr_rank,harmonicRank:value.hc_rank,hosts:Number.isSafeInteger(value.hosts)&&value.hosts>=0?value.hosts:null};
}
function parseResponse(domain,payload){
 if(!payload||!Array.isArray(payload.results)||!Array.isArray(payload.not_found)||!validPeriod(payload.latest_period))throw Error('Unexpected domain data response');
 const matches=name=>typeof name==='string'&&(domain===name||domain.endsWith('.'+name));
 const record=payload.results.find(row=>matches(row?.domain));
 const base={domain,source:SOURCE,indexPeriod:payload.latest_period,dataVersion:typeof payload.data_version==='string'?payload.data_version.slice(0,64):null};
 if(!record){
  if(payload.not_found.some(matches))return {...base,status:'not_found'};
  throw Error('Domain missing from response');
 }
 const latest=point(record.latest?.period,record.latest);
 if(!latest)throw Error('Invalid rank data');
 const history=Object.entries(record).filter(([key])=>key.startsWith('data_')).map(([key,value])=>point(key.slice(5),value)).filter(Boolean);
 // Provider history keys are calendar releases; sort with month order and coarse historical labels.
 const month={early:0,jan:1,feb:2,mar:3,apr:4,may:5,jun:6,mid:6,jul:7,aug:8,sep:9,oct:10,nov:11,late:12,dec:12};
 const order=p=>Number(p.slice(0,4))*100+(month[p.slice(5)]??0);
 history.sort((a,b)=>order(a.period)-order(b.period));
 return {...base,status:'ok',matchedDomain:record.domain,latest,history,tier:typeof record.tier?.name==='string'?record.tier.name.slice(0,40):null};
}
function createClient(options={}){
 const fetchImpl=options.fetchImpl??root.fetch?.bind(root);
 const now=options.now??Date.now;
 const timeoutMs=options.timeoutMs??4500;
 let storage=options.storage;try{if(storage===undefined)storage=root.localStorage;}catch{storage=null;}
 const records=new Map(),pending=new Map(),retryAfter=new Map();let cooldownUntil=0;
 try{
  const saved=JSON.parse(storage?.getItem(CACHE_KEY)||'[]');
  if(Array.isArray(saved))for(const item of saved.slice(-MAX_CACHE)){
   if(item&&typeof item.domain==='string'&&Number.isFinite(item.savedAt)&&item.savedAt<=now()&&['ok','not_found'].includes(item.status)&&
      (item.status==='not_found'||point(item.latest?.period,{pr_rank:item.latest?.pageRank,hc_rank:item.latest?.harmonicRank,hosts:item.latest?.hosts})))records.set(item.domain,item);
  }
 }catch{}
 const unavailable=(domain,reason)=>({domain,status:'unavailable',source:SOURCE,reason});
 function persist(){
  try{storage?.setItem(CACHE_KEY,JSON.stringify([...records.values()].filter(x=>['ok','not_found'].includes(x.status)).slice(-MAX_CACHE)));}catch{}
 }
 function remember(result){
  const data={...result,savedAt:now()};records.delete(data.domain);records.set(data.domain,data);
  while(records.size>MAX_CACHE)records.delete(records.keys().next().value);
  if(data.status==='ok'||data.status==='not_found')persist();return data;
 }
 function peek(input){
  const domain=normalizeDomain(input),record=records.get(domain);
  if(!record)return null;const expired=now()-record.savedAt>=(record.status==='unavailable'?ERROR_TTL:TTL);
  return expired?null:{...record,cache:true};
 }
 async function request(domain){
  if(!publicDomain(domain))return unavailable(domain,'non_public');
  const cached=peek(domain);if(cached)return cached;
  if(now()<cooldownUntil)return unavailable(domain,'rate_limited');
  const stale=records.get(domain);
  if(stale?.status==='ok'&&now()<(retryAfter.get(domain)||0))return {...stale,cache:true,stale:true};
  if(!fetchImpl)return unavailable(domain,'network');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(ENDPOINT+'?domains='+encodeURIComponent(domain),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(response.status===429){cooldownUntil=now()+ERROR_TTL;throw Error('rate_limited');}
   if(!response.ok)throw Error('network');
   return remember(parseResponse(domain,await response.json()));
  }catch(error){
   if(stale?.status==='ok'){retryAfter.set(domain,now()+ERROR_TTL);return {...stale,cache:true,stale:true};}
   return remember(unavailable(domain,error?.message==='rate_limited'?'rate_limited':controller.signal.aborted?'timeout':'network'));
  }finally{clearTimeout(timer);}
 }
 function lookup(input){
  const domain=normalizeDomain(input);
  if(pending.has(domain))return pending.get(domain);
  const task=request(domain).finally(()=>pending.delete(domain));pending.set(domain,task);return task;
 }
 return {lookup,peek};
}
root.AhilinkoDomainData={createClient,parseResponse,publicDomain,SOURCE};
if(typeof module!=='undefined')module.exports=root.AhilinkoDomainData;
})(typeof window!=='undefined'?window:globalThis);
