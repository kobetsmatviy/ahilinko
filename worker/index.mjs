// Shared generator and gameplay code: server computes scores from submitted input events.
import '../js/generator.js';
import '../js/game.js';
const G=globalThis.AhilinkoGenerator,Game=globalThis.AhilinkoGame;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowedKind=new Set(['hat','snare','kick','crash']);
export function normalizePublicDomain(value){
 if(typeof value!=='string'||value.length>253)return null;
 try{const d=G.normalize(value);return d===value&&!/^(?:\d+\.){3}\d+$/.test(d)&&!/(?:^|\.)(?:local|localhost|internal|invalid|test|example|lan|home|onion)$/.test(d)?d:null;}catch{return null;}
}
export function replay(domain,events){
 if(!Array.isArray(events)||events.length>1500)return null;
 const game=new Game.MinuteChallenge(G.generate(domain).pattern);
 for(const e of events){
  if(!e||!allowedKind.has(e.kind)||!Number.isInteger(e.ms)||e.ms<0||e.ms>=60000)return null;
  const result=game.hit(e.kind,e.ms);if(result.ignored||game.finished)return null;
 }
 return game.finish();
}
export function locationFields(country,city){
 if(typeof country!=='string'||typeof city!=='string'||country.length>2||city.length>48)return null;
 country=country.toUpperCase();city=city.trim().normalize('NFC');
 if(country&&!/^[A-Z]{2}$/.test(country))return null;
 if(city&&!/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]{0,47}$/u.test(city))return null;
 return {country:country||null,city:city||null};
}
// Cloudflare-derived approximate geography; never store the raw IP, UA, or street.
export function playCountry(cf){const country=cf?.country;return typeof country==='string'&&/^[A-Z]{2}$/.test(country)&&!['XX','ZZ'].includes(country)?country:null;}
const MIN_GROUP=3;
const breakdownFields=['city','region','timezone','provider','device_type','os','browser','language'];
export function playDetails(req){
 const cf=req.cf||{},ua=(req.headers.get('User-Agent')||'').slice(0,512);
 const clean=value=>typeof value==='string'&&value.trim()?value.trim().slice(0,80):null;
 const tablet=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua);
 const device=ua?(tablet?'Tablet':/Mobile|iPhone|iPod/i.test(ua)?'Mobile':'Desktop'):null;
 const os=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/CrOS/i.test(ua)?'ChromeOS':/Macintosh|Mac OS/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':null;
 const browser=/Edg|EdgiOS/i.test(ua)?'Edge':/OPR|Opera/i.test(ua)?'Opera':/SamsungBrowser/i.test(ua)?'Samsung Internet':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':null;
 const language=(req.headers.get('Accept-Language')||'').match(/^[a-z]{2,3}(?=[-,;\s]|$)/i)?.[0].toLowerCase()||null;
 return [clean(cf.city),clean(cf.region),clean(cf.timezone),clean(cf.asOrganization),device,os,browser,language];
}
export const TOP_COUNTRIES_SQL=`WITH top AS (SELECT country,plays FROM country_plays ORDER BY plays DESC,country ASC LIMIT 10),
 cities AS (SELECT p.country,d.city,count(*) AS n,ROW_NUMBER() OVER(PARTITION BY p.country ORDER BY count(*) DESC,d.city) AS rn
 FROM top JOIN plays p ON p.country=top.country JOIN play_details d ON d.play_id=p.id WHERE d.city IS NOT NULL GROUP BY p.country,d.city HAVING count(DISTINCT p.device)>=3)
 SELECT top.country,top.plays,cities.city FROM top LEFT JOIN cities ON cities.country=top.country AND cities.rn=1 ORDER BY top.plays DESC,top.country ASC`;
function json(body,status,cors){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...cors}});}
export default {async fetch(req,env){
 const origin=req.headers.get('Origin'),allowed=String(env.ALLOWED_ORIGINS||'https://ahilinko.com,https://www.ahilinko.com,https://kobetsmatviy.github.io').split(',').map(x=>x.trim());
 const cors=origin&&allowed.includes(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}:{};
 const send=(body,status=200)=>json(body,status,cors);
 if(origin&&!allowed.includes(origin))return send({error:'origin'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const url=new URL(req.url),DB=env.DB;
 const now=Date.now();
 try{
  if(req.method==='GET'&&url.pathname==='/stats'){
   const results=await DB.batch([
    DB.prepare('SELECT domains,players,total_plays,countries FROM global_totals WHERE id=1'),
    DB.prepare('SELECT count(*) AS n FROM global_players WHERE last_play_at>=?').bind(now-300000),
    DB.prepare(TOP_COUNTRIES_SQL)
   ]);
   const totals=results[0].results[0];if(!totals)return send({error:'Stats not initialized'},503);
   return send({domains:totals.domains,players:totals.players,totalPlays:totals.total_plays,countries:totals.countries,activePlayers:results[1].results[0].n,topCountries:results[2].results});
  }
  if(req.method==='GET'&&url.pathname==='/country'){
   const code=playCountry({country:url.searchParams.get('code')});if(!code)return send({error:'country'},400);
   const summary=await DB.prepare(`SELECT count(DISTINCT p.device) AS players,count(DISTINCT p.domain) AS domains,count(*) AS plays,
    sum(CASE WHEN p.kind='listen' THEN 1 ELSE 0 END) AS listens,sum(CASE WHEN p.kind='challenge' THEN 1 ELSE 0 END) AS challenges,
    count(c.play_id) AS completed FROM plays p LEFT JOIN challenge_completions c ON c.play_id=p.id WHERE p.country=?`).bind(code).first();
   if(!summary||summary.players<MIN_GROUP)return send({available:false});
   const results=await DB.batch(breakdownFields.map(field=>DB.prepare(`SELECT d.${field} AS label,count(*) AS plays FROM plays p JOIN play_details d ON d.play_id=p.id
    WHERE p.country=? AND d.${field} IS NOT NULL GROUP BY d.${field} HAVING count(DISTINCT p.device)>=3 ORDER BY plays DESC,label LIMIT 3`).bind(code)));
   return send({available:true,...summary,breakdowns:Object.fromEntries(breakdownFields.map((field,i)=>[field,results[i].results]))});
  }
  if(req.method==='GET'&&url.pathname==='/domain'){
   const domain=normalizePublicDomain(url.searchParams.get('name'));if(!domain)return send({error:'domain'},400);
   const row=await DB.prepare('SELECT total_plays,unique_players FROM domains WHERE domain=?').bind(domain).first();
   if(!row)return send({rank:null,uniquePlayers:0,totalPlays:0,worldRecord:null,topPlayers:[]});
   const ranking=await DB.prepare('SELECT count(*)+1 AS rank FROM domains WHERE unique_players>?').bind(row.unique_players).first();
   const top=await DB.prepare('SELECT score,country,city FROM best_records WHERE domain=? ORDER BY score DESC,finished_at ASC LIMIT 5').bind(domain).all();
   return send({rank:ranking.rank,uniquePlayers:row.unique_players,totalPlays:row.total_plays,worldRecord:top.results[0]?.score??null,topPlayers:top.results});
  }
  if(req.method==='GET'&&url.pathname==='/discover'){
   const mode=url.searchParams.get('mode');
   const result=mode==='recent'?await DB.prepare('SELECT domain FROM domain_activity ORDER BY last_play_at DESC,domain ASC LIMIT 12').all():mode==='popular'?await DB.prepare('SELECT domain,total_plays AS plays FROM domains ORDER BY total_plays DESC,domain ASC LIMIT 12').all():mode==='new'?await DB.prepare('SELECT domain,created_at AS createdAt FROM domains ORDER BY created_at DESC,domain ASC LIMIT 12').all():mode==='trending'?await DB.prepare('SELECT domain FROM plays WHERE started_at>? GROUP BY domain ORDER BY count(DISTINCT device) DESC,count(*) DESC,domain ASC LIMIT 12').bind(now-7*86400000).all():null;
   return result?send({domains:result.results.map(r=>r.domain),...(['new','popular'].includes(mode)?{items:result.results}: {})}):send({error:'mode'},400);
  }
  if(req.method==='GET'&&url.pathname==='/catalog'){
   // Only domains with enough real recorded activity are eligible for static SEO pages.
   const rows=await DB.prepare('SELECT d.domain,d.total_plays,d.unique_players, (SELECT max(b.score) FROM best_records b WHERE b.domain=d.domain) AS world_record FROM domains d WHERE d.unique_players>=5 AND d.total_plays>=10 ORDER BY d.unique_players DESC,d.domain LIMIT 500').all();
   return send({domains:rows.results});
  }
  if(req.method!=='POST'||!['/start','/finish','/complete'].includes(url.pathname))return send({error:'not found'},404);
  if(!origin||!allowed.includes(origin))return send({error:'origin'},403);
  if(Number(req.headers.get('Content-Length')||0)>100000)return send({error:'body'},413);
  const raw=await req.text();if(raw.length>100000)return send({error:'body'},413);
  let data;try{data=JSON.parse(raw);}catch{return send({error:'json'},400);}
  if(!data||!UUID.test(data.device||'')||!UUID.test(data.id||''))return send({error:'id'},400);
  if(url.pathname==='/start'){
   const domain=normalizePublicDomain(data.domain);if(!domain||!['listen','challenge'].includes(data.kind))return send({error:'domain/kind'},400);
   const existing=await DB.prepare('SELECT id,device,domain,kind FROM plays WHERE id=?').bind(data.id).first();
   if(existing)return existing.device===data.device&&existing.domain===domain&&existing.kind===data.kind?send({id:data.id}):send({error:'conflict'},409);
   // Idempotency and a conservative per-device limit. Anonymous IDs cannot prove human identity.
   const recent=await DB.prepare('SELECT count(*) AS n FROM plays WHERE device=? AND started_at>?').bind(data.device,now-60000).first();
   if(recent.n>=20)return send({error:'rate limit'},429);
   await DB.batch([
    DB.prepare('INSERT OR IGNORE INTO plays(id,domain,device,kind,started_at,country) VALUES(?,?,?,?,?,?)').bind(data.id,domain,data.device,data.kind,now,playCountry(req.cf)),
    DB.prepare('INSERT OR IGNORE INTO play_details SELECT id,?,?,?,?,?,?,?,? FROM plays WHERE id=? AND device=? AND domain=? AND kind=?').bind(...playDetails(req),data.id,data.device,domain,data.kind)
   ]);
   const saved=await DB.prepare('SELECT device,domain,kind FROM plays WHERE id=?').bind(data.id).first();
   return saved?.device===data.device&&saved.domain===domain&&saved.kind===data.kind?send({id:data.id}):send({error:'conflict'},409);
  }
  const session=await DB.prepare('SELECT domain,device,kind,started_at FROM plays WHERE id=?').bind(data.id).first();
  if(!session||session.device!==data.device||session.kind!=='challenge')return send({error:'session'},404);
  if(url.pathname==='/complete'){
   const existing=await DB.prepare('SELECT play_id FROM challenge_completions WHERE play_id=?').bind(data.id).first();
   if(existing)return send({ok:true});
   if(now-session.started_at<55000||now-session.started_at>600000)return send({error:'round duration'},422);
   await DB.prepare('INSERT OR IGNORE INTO challenge_completions(play_id) VALUES(?)').bind(data.id).run();
   return send({ok:true});
  }
  const previous=await DB.prepare('SELECT score FROM results WHERE play_id=?').bind(data.id).first();if(previous)return send({ok:true,score:previous.score});
  if(now-session.started_at<55000||now-session.started_at>600000)return send({error:'round duration'},422);
  const region=locationFields(data.country||'',data.city||''),stats=replay(session.domain,data.events);
  if(!region||!stats)return send({error:'input'},422);
  await DB.prepare('INSERT OR IGNORE INTO results(play_id,domain,device,score,country,city,finished_at) VALUES(?,?,?,?,?,?,?)').bind(data.id,session.domain,data.device,stats.score,region.country,region.city,now).run();
  const result=await DB.prepare('SELECT score FROM results WHERE play_id=?').bind(data.id).first();
  return send({ok:true,score:result.score});
 }catch(error){return send({error:'Service unavailable'},503);}
}};
