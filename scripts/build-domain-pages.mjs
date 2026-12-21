// Generate useful, crawlable domain pages from real engagement only. Never deploys.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizePublicDomain} from '../worker/index.mjs';
import '../js/generator.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=process.argv[2],out=resolve(process.argv[3]||root);
if(!source)throw new Error('Usage: node scripts/build-domain-pages.mjs <Worker HTTPS URL or catalog JSON> [output folder]');
const data=/^https:\/\//.test(source)?await fetch(source.replace(/\/$/,'')+'/catalog').then(r=>{if(!r.ok)throw new Error('Catalog unavailable');return r.json();}):JSON.parse(await readFile(source,'utf8'));
if(!Array.isArray(data.domains))throw new Error('Invalid catalog');
const template=await readFile(resolve(root,'index.html'),'utf8');
const rows=[...new Map(data.domains.filter(r=>normalizePublicDomain(r.domain)&&Number.isSafeInteger(r.unique_players)&&r.unique_players>=5&&Number.isSafeInteger(r.total_plays)&&r.total_plays>=10&&r.total_plays>=r.unique_players).map(r=>[r.domain,r])).values()].slice(0,500);
if(!rows.length){console.log('No eligible domains; no pages or sitemap written.');process.exit(0);}
const links=[];
for(const r of rows){
 const domain=r.domain,track=globalThis.AhilinkoGenerator.generate(domain),url='https://ahilinko.com/domain/'+domain+'/';
 const title='Play '+domain+' on Virtual Drums – Ahilinko',desc='Play the '+domain+' '+track.style.toLowerCase()+' drum groove at '+track.bpm+' BPM. Listen, play the 60-second drum challenge, and try to beat your record.';
 const page=template.replace('<head>','<head>\n<base href="../../">\n<link rel="canonical" href="'+url+'">')
  .replace(/<title>.*?<\/title>/,'<title>'+title+'</title>').replace(/(<meta name="description" content=")[^"]*"/,'$1'+desc+'"').replace(/(<meta property="og:title" content=")[^"]*"/,'$1'+title+'"').replace(/(<meta property="og:description" content=")[^"]*"/,'$1'+desc+'"')
  .replace('<body>','<body data-domain="'+domain+'">').replace(/<h1>.*?<\/h1>/,'<h1>Play drums for<br><em>'+domain+'</em></h1>')
  .replace(/(id="domain"[^>]*value=")ahilinko\.com"/,'$1'+domain+'"').replace(/(id="trackDomain">)ahilinko\.com/,'$1'+domain)
  .replace('</main>','<p class="sub" style="text-align:center;margin:24px auto">Catalog snapshot: '+r.unique_players+' unique browser players, '+r.total_plays+' recorded plays. '+track.style+' · '+track.bpm+' BPM. <a target="_blank" rel="noopener noreferrer" href="domains/">Explore more domain beats</a>.</p>\n</main>');
 const folder=resolve(out,'domain',domain);await mkdir(folder,{recursive:true});await writeFile(resolve(folder,'index.html'),page);links.push({domain,url});
}
await mkdir(resolve(out,'domains'),{recursive:true});
await writeFile(resolve(out,'domains','index.html'),'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Explore domain drum beats – Ahilinko</title><link rel="stylesheet" href="../css/style.css"><link rel="canonical" href="https://ahilinko.com/domains/"></head><body><main style="max-width:900px;margin:40px auto;padding:20px"><h1>Explore domain drum beats</h1><ul>'+links.map(r=>'<li><a target="_blank" rel="noopener noreferrer" href="../domain/'+r.domain+'/">'+r.domain+'</a></li>').join('')+'</ul><a target="_blank" rel="noopener noreferrer" href="../">Play another domain</a></main></body></html>');
await writeFile(resolve(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['https://ahilinko.com/','https://ahilinko.com/domains/',...links.map(r=>r.url)].map(u=>'<url><loc>'+u+'</loc></url>').join('')+'</urlset>\n');
console.log('Generated '+links.length+' domain pages, catalog and sitemap.');
