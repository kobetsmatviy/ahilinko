(function(root){
'use strict';
const LOCAL='ahilinko:stats:v1',DEVICE='ahilinko:device:v1',UUID=/^[0-9a-f-]{36}$/i;
function createClient(options={}){
 let storage=options.storage;try{if(storage===undefined)storage=root.localStorage;}catch{storage=null;}
 const fetchImpl=options.fetchImpl??root.fetch?.bind(root),base=String(options.apiBase??root.AhilinkoStatsConfig?.apiBase??'').replace(/\/$/,'');
 const enabled=/^https:\/\/[^/]+(?:\/[^?#]*)?$/.test(base)&&Boolean(fetchImpl);
 const uuid=options.uuid??(()=>root.crypto?.randomUUID?.());let device=null,records={};
 try{device=storage?.getItem(DEVICE);records=JSON.parse(storage?.getItem(LOCAL)||'{}');if(!records||typeof records!=='object'||Array.isArray(records))records={};}catch{}
 if(!UUID.test(device||'')){device=uuid();try{if(device)storage?.setItem(DEVICE,device);}catch{}}
 function local(domain){const v=Object.hasOwn(records,domain)?records[domain]:null;return {plays:Number.isSafeInteger(v?.plays)?v.plays:0,best:Number.isSafeInteger(v?.best)?v.best:null,firstSeen:Number.isSafeInteger(v?.firstSeen)?v.firstSeen:null};}
 function save(domain,value){records={...records,[domain]:value};const keys=Object.keys(records);if(keys.length>500)delete records[keys[0]];try{storage?.setItem(LOCAL,JSON.stringify(records));}catch{}}
 async function call(path,body){if(!enabled)return null;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
  try{const r=await fetchImpl(base+path,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});if(!r.ok)return null;return await r.json();}
  catch{return null;}finally{clearTimeout(timer);}
 }
 function play(domain,kind){
  const value=local(domain);save(domain,{...value,plays:value.plays+1,firstSeen:value.plays===0?Date.now():value.firstSeen});
  const id=uuid();return {id,remote:device&&id?call('/start',{domain,kind,device,id}):Promise.resolve(null)};
 }
 function popularDomains(){return Object.keys(records).filter(d=>local(d).plays>0).sort((a,b)=>local(b).plays-local(a).plays||a.localeCompare(b)).slice(0,12);}
 function newDomains(){return Object.keys(records).filter(d=>local(d).plays>0).sort((a,b)=>(local(b).firstSeen??0)-(local(a).firstSeen??0)||a.localeCompare(b)).slice(0,12);}
 function saveBest(domain,score){const value=local(domain);save(domain,{...value,best:Math.max(value.best??0,score)});}
 async function publish(session,events,country,city){const remote=await session?.remote;if(!remote?.id||!device)return null;return call('/finish',{id:remote.id,device,events,country,city});}
 async function complete(session){const remote=await session?.remote;if(!remote?.id||!device)return null;return call('/complete',{id:remote.id,device});}
 return {enabled,local,play,saveBest,popularDomains,newDomains,publish,complete,global:async()=>device?await call('/stats',{device})??await call('/stats'):call('/stats'),domain:domain=>call('/domain?name='+encodeURIComponent(domain)),discover:mode=>call('/discover?mode='+encodeURIComponent(mode)),random:()=>call('/random')};
}
root.AhilinkoStats={createClient};if(typeof module!=='undefined')module.exports=root.AhilinkoStats;
})(typeof window!=='undefined'?window:globalThis);
