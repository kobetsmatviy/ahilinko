(function(){
'use strict';
const G=window.AhilinkoGenerator,A=window.AhilinkoAudio,Game=window.AhilinkoGame;
const $=id=>document.getElementById(id);
const D=window.AhilinkoDomainData?.createClient(),R=window.AhilinkoDomainAge?.createClient();let domainDataToken=0;
const keys={Space:'kick',KeyA:'snare',KeyW:'hat',KeyD:'crash'};
const names={hat:'HAT',snare:'SNARE',kick:'KICK',crash:'CRASH'};
const keyLabels={hat:'W',snare:'A',kick:'SPACE',crash:'D'};
const colors={hat:'var(--hat)',snare:'var(--snare)',kick:'var(--kick)',crash:'var(--crash)'};
let soundLocked=false,sharedSound=false,latestData=null,latestAge=null,ageLoading=false,rankLoading=false;
let track,mode='idle',pendingMode=null,pausedStep=null,firstStep=0,timer=null,raf=null,game=null,startedAt=0,stepDuration=0,nextStep=0,lastVisual=-99,playToken=0,feedbackTimer;const flashTimers={};let cells=[],displayBar=0;
const examples=["drummersurvival.com","alexakhilova.com","seobaza.com.ua","eproves.com","corydo.com","motsac.com","whatsuits.me","google.com","ahrefs.com"];
const recommended=["github.com","youtube.com","wikipedia.org","reddit.com","spotify.com","semrush.com","stackoverflow.com","cloudflare.com"];
let discoverMode='recommended',sessionRecents=[];
const FALLBACK_ICON='assets/favicon.svg';
const RECENT_KEY='ahilinko:recent-domains:v1';
let suggestions=[],suggestionIndex=-1;
function favicon(img,domain){
 if(!img)return;
 img.referrerPolicy='no-referrer';
 img.onerror=()=>{img.onerror=null;img.src=FALLBACK_ICON;};
 img.src=domain?'https://www.google.com/s2/favicons?domain='+encodeURIComponent(domain)+'&sz=64':FALLBACK_ICON;
}
function recentDomains(){
 try{const raw=JSON.parse(localStorage.getItem(RECENT_KEY)||'[]');return [...new Set([...sessionRecents,...(Array.isArray(raw)?raw.filter(x=>typeof x==='string').map(x=>{try{return G.normalize(x);}catch{return null;}}).filter(Boolean):[])])].slice(0,12);}catch{return sessionRecents.slice();}
}
function rememberDomain(domain){
 sessionRecents=[domain,...recentDomains().filter(d=>d!==domain)].slice(0,12);
 try{localStorage.setItem(RECENT_KEY,JSON.stringify(sessionRecents));}catch{}
 renderDiscover();
}
function renderDiscover(){
 const list=$('discoverList');list.replaceChildren();
 const isRecent=discoverMode==='recent',domains=isRecent?recentDomains():recommended;
 $('discoverRecommended').setAttribute('aria-pressed',String(!isRecent));$('discoverRecent').setAttribute('aria-pressed',String(isRecent));
 $('discoverEmpty').hidden=domains.length>0;$('discoverNote').textContent=isRecent?'Saved on this browser only.':'A curated selection, not a live ranking.';
 for(const domain of domains){
  const btn=document.createElement('button');btn.type='button';btn.className='discover-item';btn.setAttribute('aria-label','Play '+domain);
  if(domain===track?.domain)btn.classList.add('is-active');
  const img=document.createElement('img');img.className='domain-favicon';img.alt='';img.width=20;img.height=20;img.loading='lazy';
  if(isRecent)img.src=FALLBACK_ICON;else favicon(img,domain);
  const name=document.createElement('span');name.textContent=domain;
  const play=document.createElement('span');play.className='discover-play';play.textContent='▶';play.setAttribute('aria-hidden','true');
  btn.append(img,name,play);btn.addEventListener('click',()=>playDomain(domain));list.append(btn);
 }
}
function closeSuggestions(){
 $('domainSuggestions').hidden=true;$('domain').setAttribute('aria-expanded','false');$('domain').removeAttribute('aria-activedescendant');suggestionIndex=-1;
}
function selectSuggestion(index){
 suggestionIndex=index;
 Array.from($('domainSuggestions').children).forEach((el,i)=>el.setAttribute('aria-selected',String(i===index)));
 if(index>=0){$('domain').setAttribute('aria-activedescendant','domain-option-'+index);$('domainSuggestions').children[index]?.scrollIntoView({block:'nearest'});}
 else $('domain').removeAttribute('aria-activedescendant');
}
function showSuggestions(all=false){
 const raw=$('domain').value.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').split(/[/?#]/)[0];
 const recent=recentDomains();
 suggestions=[...new Set([...recent,...examples,...recommended])].filter(d=>(all||!raw||d.includes(raw))).slice(0,8);
 const list=$('domainSuggestions');list.replaceChildren();suggestionIndex=-1;
 for(const [i,d] of suggestions.entries()){
  const item=document.createElement('div');item.id='domain-option-'+i;item.className='domain-suggestion';item.setAttribute('role','option');item.setAttribute('aria-selected','false');
  const img=document.createElement('img');img.className='domain-favicon';img.alt='';img.src=FALLBACK_ICON; // Never send drafts/history to an external favicon service until played.
  const label=document.createElement('span');label.textContent=d;const note=document.createElement('small');note.textContent=recent.includes(d)?'Recent':'Example';item.append(img,label,note);
  item.addEventListener('pointerdown',e=>e.preventDefault());item.addEventListener('click',()=>playDomain(d));list.append(item);
 }
 if(!suggestions.length){closeSuggestions();return;}
 list.hidden=false;$('domain').setAttribute('aria-expanded','true');$('domain').removeAttribute('aria-activedescendant');
}
function playDomain(value){
 let domain;try{domain=G.normalize(value);}catch(e){$('domainError').textContent=e.message;$('domainError').hidden=false;return;}
 if(!track||domain!==track.domain){if(!setTrack(domain))return;}
 else{$('domain').value=domain;$('domainError').hidden=true;}
 closeSuggestions();$('domain').blur();start('listen');
}
function syncTransport(){
 const listening=mode==='listen'||pendingMode==='listen';
 let same=false;try{same=G.normalize($('domain').value)===track?.domain;}catch{}
 const domainActive=listening&&same;
 $('domainPlay').setAttribute('aria-pressed',String(domainActive));$('domainPlayText').textContent=domainActive?'Pause':'Play';
 $('listen').setAttribute('aria-pressed',String(listening));$('listenText').textContent=listening?'Pause':pausedStep!==null?'Resume':'Listen';
 const playing=mode==='game'||pendingMode==='game';$('play').setAttribute('aria-pressed',String(playing));$('playText').textContent=playing?'Stop challenge':'Play challenge';
}
const rankFormat=n=>Number(n).toLocaleString('en-US');
function formatPeriod(period){const [year,month]=period.split('_');return month.charAt(0).toUpperCase()+month.slice(1)+' '+year;}
function setCheckState(){$('checkDomainData').disabled=rankLoading||ageLoading;}
function renderDomainData(data){
 latestData=['ok','not_found'].includes(data?.status)?data:null;
 rankLoading=data?.status==='loading';setCheckState();
 const status=$('domainDataStatus'),detail=$('domainDataDetail');
 $('rankHistory').hidden=true;$('rankHistoryList').replaceChildren();
 $('rankStats').hidden=false;$('pageRank').textContent=rankLoading?'Checking…':data?.status==='ok'?'#'+rankFormat(data.latest.pageRank):data?.status==='not_found'?'Unranked':data?'Unavailable':'—';
 $('rankNote').textContent='Lower rank = higher position in the index.';
 status.textContent=!data?'Check domain data':rankLoading?'Checking PageRank…':data.status==='ok'?'PageRank found':data.status==='not_found'?'Not in the PageRank index':'Rank service unavailable';
 detail.textContent=!data?'Uses public rank and registration services.':rankLoading?'Your current beat stays unchanged.':data.status==='not_found'?'Unranked is a game rule, not proof of zero backlinks.':data.status==='ok'?(data.matchedDomain!==data.domain?'Data for '+data.matchedDomain+' · ':'')+'As of '+formatPeriod(data.latest.period)+(data.stale?' · expired cache':data.cache?' · cached':''):'A name-based rhythm is available.';
 if(data?.status==='ok'){
  const points=[...(data.history||[])].filter(p=>p.period!==data.latest.period);points.push(data.latest);
  const recent=points.slice(-5).reverse();$('rankHistory').hidden=recent.length<2;
  for(const p of recent){const li=document.createElement('li'),period=document.createElement('span'),rank=document.createElement('strong');period.textContent=formatPeriod(p.period);rank.textContent='#'+rankFormat(p.pageRank);li.append(period,rank);$('rankHistoryList').append(li);}
 }
 const trend=G.rankTrend(latestData),growth=$('rankGrowth');
 growth.classList.toggle('growing',trend?.change>0);growth.classList.toggle('declining',trend?.change<0);
 growth.textContent=trend?(trend.change>0?'+':'')+trend.change.toFixed(1)+'%':'—';
 $('growthNote').textContent=trend?formatPeriod(trend.previous)+' → '+formatPeriod(trend.latest):'Two observed ranks are needed.';
 renderMetricEffects();renderSoundAction();
}
function renderAgeData(data){
 latestAge=data?.status==='ok'?data:null;ageLoading=data?.status==='loading';setCheckState();
 if(latestAge){
  const date=new Date(latestAge.registeredAt),now=new Date();
  let months=(now.getUTCFullYear()-date.getUTCFullYear())*12+now.getUTCMonth()-date.getUTCMonth()-(now.getUTCDate()<date.getUTCDate()?1:0);
  months=Math.max(0,months);const years=Math.floor(months/12);
  $('domainAge').textContent=years?years+' '+(years===1?'year':'years'):months?months+' '+(months===1?'month':'months'):'< 1 month';
  $('ageNote').textContent='Registered '+date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+(data.matchedDomain!==data.domain?' · '+data.matchedDomain:'')+(data.cache?' · cached':'');
 }else{
  $('domainAge').textContent=ageLoading?'Checking…':data?'Unavailable':'—';
  $('ageNote').textContent=data?.reason==='unsupported'?'No supported RDAP registry for this TLD.':data?.reason==='non_public'?'No public registration lookup.':'Registration date via RDAP.';
 }
 renderMetricEffects();renderSoundAction();
}
function resetDomainData(){
 domainDataToken++;
 try{renderDomainData(D?.peek(track.domain)||null);}catch{renderDomainData(null);}
 try{renderAgeData(R?.peek(track.domain)||null);}catch{renderAgeData(null);}
}
async function lookupDomainData(){
 if(!D||!track)return null;
 const domain=track.domain,token=domainDataToken;
 try{
  const cached=D.peek(domain);if(cached){renderDomainData(cached);return cached;}
  renderDomainData({status:'loading'});const data=await D.lookup(domain);
  if(token===domainDataToken&&track.domain===domain){renderDomainData(data);return data;}
 }catch{if(token===domainDataToken&&track.domain===domain)renderDomainData({status:'unavailable'});}
 return null;
}
async function lookupAgeData(){
 if(!R||!track)return null;
 const domain=track.domain,token=domainDataToken;
 try{
  const cached=R.peek(domain);if(cached){renderAgeData(cached);return cached;}
  renderAgeData({status:'loading'});const data=await R.lookup(domain);
  if(token===domainDataToken&&track.domain===domain){renderAgeData(data);return data;}
 }catch{if(token===domainDataToken&&track.domain===domain)renderAgeData({status:'unavailable'});}
 return null;
}
function scoreKey(){return 'ahilinko:best:guided-v2:'+track.domain+(track.sound===G.NAME_SOUND?'':':'+track.sound);}
function bestScore(){try{return Number(localStorage.getItem(scoreKey())||0)||0;}catch{return 0;}}
function saveBest(score){try{localStorage.setItem(scoreKey(),String(Math.max(score,bestScore())));}catch{}}
function message(text){$('feedback').textContent=text;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>$('feedback').textContent='',4000);}
function setStatus(text){$('stageStatus').textContent=text;}
function flash(kind){const stick=document.querySelector('.stick-'+(kind==='snare'?'left':'right'));if(stick){stick.classList.remove('strike');void stick.offsetWidth;stick.classList.add('strike');}const el=document.querySelector('.drum[data-instrument="'+kind+'"]');if(!el)return;el.classList.add('active');clearTimeout(flashTimers[kind]);flashTimers[kind]=setTimeout(()=>el.classList.remove('active'),130);}
function syncBarControls(){
 document.querySelectorAll('[data-bar]').forEach(btn=>{const active=Number(btn.dataset.bar)===displayBar;btn.setAttribute('aria-pressed',String(active));btn.disabled=mode!=='idle';});
}
function renderPattern(bar=displayBar){
 displayBar=bar;const pattern=track.pattern[bar];
 const target=$('steps');target.replaceChildren();cells=[];
 target.setAttribute('aria-label','Rhythm pattern, bar '+(bar+1)+' of '+track.bars);
 syncBarControls();
 function el(cls,text){const x=document.createElement('div');x.className=cls;if(text)x.textContent=text;return x;}
 target.append(el('step-label',''));for(let i=0;i<16;i++)target.append(el('step-number',i%4===0?String(i/4+1):'·'));
 for(const kind of G.instruments){target.append(el('step-label',names[kind]));const row=[];for(let i=0;i<16;i++){const item=el('step'+(i%4===0?' beat':'')+(pattern[kind].includes(i)?' on':''));item.style.setProperty('--instrument',colors[kind]);item.title=names[kind]+' · step '+(i+1)+(pattern[kind].includes(i)?' · hit':'');target.append(item);row.push(item);}cells.push(row);}
}
function visualStep(step){for(const row of cells)for(let i=0;i<row.length;i++){row[i].classList.toggle('current',i===step);row[i].classList.remove('awaiting');}document.querySelectorAll('.drum.expected').forEach(el=>el.classList.remove('expected'));}
function renderGuided(prefix='Waiting'){
 const group=game?.current();if(!group)return;
 if(displayBar!==group.bar)renderPattern(group.bar);
 visualStep(group.step);
 const pending=game.pending();
 for(const kind of pending){const row=G.instruments.indexOf(kind);cells[row]?.[group.step]?.classList.add('awaiting');document.querySelector('.drum[data-instrument="'+kind+'"]')?.classList.add('expected');}
 setStatus(prefix+': '+pending.map(kind=>keyLabels[kind]).join(' + ')+' · Bar '+(group.bar+1)+'/'+track.bars+' · '+(game.position+1)+'/'+game.groups.length);
 $('barLabel').textContent='BAR '+(group.bar+1)+' / '+track.bars+' · YOUR PACE';
}
function renderScore(){if(!game)return;const s=game.stats();$('accuracy').textContent=s.accuracy+'%';$('score').textContent=s.score;$('combo').textContent=s.combo+'×';$('best').textContent=bestScore()||'—';}
function stop(text='Ready to play'){
 playToken++;pendingMode=null;pausedStep=null;A.cancelAuto();clearInterval(timer);cancelAnimationFrame(raf);timer=null;raf=null;mode='idle';visualStep(-1);syncBarControls();$('barLabel').textContent=track?'BAR '+(displayBar+1)+' / '+track.bars+' · 4/4':'4 BARS · 4/4';syncTransport();setStatus(text);
}
function candidateSound(){return G.dnaSound(latestData,latestAge);}
function renderSoundAction(){
 $('useGraphBeat').hidden=!track||rankLoading||ageLoading||(!latestData&&!latestAge)||candidateSound()===track.sound;
}
function renderMetricEffects(){
 const p=track?.profile,active=soundLocked&&p;
 const rankLabel=active&&!p.noRank?p.label:!soundLocked&&latestData?G.soundProfile(G.soundFromData(latestData))?.label:null;
 const hits=track?.pattern.reduce((total,bar)=>total+Object.values(bar).reduce((n,notes)=>n+notes.length,0),0);
 $('rankEffect').textContent=rankLabel?rankLabel+' rhythm · '+(soundLocked?hits+' hits / 4 bars':rankLabel==='Unranked'?'fewest hits':'density + fills'):soundLocked?'No rank applied · name-based rhythm':'Controls density and fills';
 const kitId=soundLocked?(p?.kit||'n'):latestAge?G.ageBand(latestAge):null,kit=kitId?G.KIT_NAMES[kitId]:null;
 const character={n:'original tone',v:'lower, darker tone',c:'deeper, warmer kick',i:'tight, softer highs',m:'higher, brighter tone'};
 $('ageEffect').textContent=kit?kit+' kit · '+character[kitId]:'Changes drum tuning and timbre';
 const trend=G.rankTrend(latestData),delta=soundLocked?(p?.appliedTrend||0):trend?trend.band==='g'?6:trend.band==='d'?-6:0:null;
 $('growthEffect').textContent=delta===null?'Changes tempo by up to 6 BPM':delta>0?'Growing · +'+delta+' BPM':delta<0?'Declining · '+delta+' BPM':'No tempo adjustment (0 BPM)';
}
function renderSound(){
 const p=track.profile;
 $('beatProfile').textContent=p?(p.dna?'DNA BEAT':p.legacy?'LEGACY BEAT':'PAGERANK BEAT')+' · '+p.label.toUpperCase():'NAME BEAT';
 $('beatProfile').title=p?.dna?'Domain DNA: rank changes rhythmic density, age changes timbre, and growth adjusts tempo.':p?'Original rhythm profile.':'Generated from the domain name.';
 $('beatProfile').classList.toggle('graph-beat',Boolean(p));
 $('soundDetail').textContent=(sharedSound?'Shared beat · ':p?.dna?'DNA beat · ':p?'Rank beat · ':'')+(p?.kitName||'Acoustic')+' kit'+(p?.appliedTrend?' · '+(p.appliedTrend>0?'+':'')+p.appliedTrend+' BPM':'')+(soundLocked?'':' · data loads on Play');
 A.setKit?.(p?.kit||'n');$('kit').dataset.era=p?.kit||'n';
 renderMetricEffects();renderSoundAction();$('styleName').textContent=track.style.toUpperCase();$('bpmLabel').replaceChildren(document.createTextNode(track.bpm+' '));const small=document.createElement('small');small.textContent='BPM';$('bpmLabel').append(small);
}
function applySound(sound){
 if(track.sound!==sound){track=G.generate(track.domain,sound);game=null;$('scoreboard').hidden=true;$('result').hidden=true;renderPattern(0);}
 renderSound();
}
function setTrack(value,updateUrl=true,sound=null){
 let generated;try{generated=G.generate(value,sound||G.NAME_SOUND);}catch(e){$('domainError').textContent=e.message;$('domainError').hidden=false;return false;}
 stop();game=null;track=generated;soundLocked=G.validSound(sound);sharedSound=soundLocked;$('insightDomain').textContent=track.domain;renderDiscover();resetDomainData();$('domainError').hidden=true;$('domain').value=track.domain;$('trackDomain').textContent=track.domain;favicon($('trackFavicon'),track.domain);favicon($('searchFavicon'),track.domain);renderSound();$('scoreboard').hidden=true;$('result').hidden=true;$('incomingChallenge').hidden=true;$('feedback').textContent='';renderPattern(0);$('barLabel').textContent='BAR 1 / '+track.bars+' · 4/4';syncTransport();
 if(updateUrl){const url=new URL(location.href);url.searchParams.set('domain',track.domain);url.searchParams.delete('score');url.searchParams.delete('acc');url.searchParams.delete('mode');url.searchParams.delete('sound');try{history.replaceState(null,'',url);}catch{}}
 return true;
}
function finishGame(){
 const s=game.finish();saveBest(s.score);stop('Challenge complete');renderScore();$('result').hidden=false;$('result').textContent='Challenge complete · '+s.hitCount+'/'+game.targets.length+' hits · '+s.extra+' wrong · best combo '+s.maxCombo+'×. Try again or share this beat.';
}
function schedule(){
 if(mode!=='listen')return;
 const now=A.now(),length=track.bars*16;
 // Skip stale notes after a suspended timer instead of playing a burst.
 nextStep=Math.max(nextStep,Math.floor((now-startedAt)/stepDuration)-1);
 while(startedAt+G.stepOffset(track,nextStep)*stepDuration<now+.09){
  const t=startedAt+G.stepOffset(track,nextStep)*stepDuration,bar=Math.floor((nextStep%length)/16),step=nextStep%16;
  if(t>=now-.025)for(const kind of G.instruments)if(track.pattern[bar][kind].includes(step)){const feel=A.humanize(kind,nextStep,track.domain);A.hit(kind,t,feel.velocity,feel);}
  nextStep++;
 }
}
function frame(){
 if(mode!=='listen')return;
 const candidate=G.currentStep(track,(A.now()-startedAt)/stepDuration),absolute=candidate<firstStep?-1:candidate;
 if(absolute!==lastVisual){
  lastVisual=absolute;const step=absolute<0?-1:absolute%16;
  if(step>=0){const bar=Math.floor((absolute%(track.bars*16))/16);if(displayBar!==bar)renderPattern(bar);$('barLabel').textContent='BAR '+(bar+1)+' / '+track.bars+' · 4/4';visualStep(step);for(const kind of G.instruments)if(track.pattern[bar][kind].includes(step))flash(kind);}
  else visualStep(-1);
 }
 raf=requestAnimationFrame(frame);
}
async function readyAudio(){
 const label=$('audioKit');
 if(label&&label.textContent==='AUDIO · READY')label.textContent='AUDIO · LOADING';
 try{
  await A.ready();
  const status=A.sampleStatus(),count=Object.values(status).reduce((sum,n)=>sum+n,0);
  if(label){label.textContent=count===7?'ACOUSTIC KIT · 7/7':count===0?'SYNTH FALLBACK':'HYBRID KIT · '+count+'/7';label.title=count===7?'All seven acoustic drum samples loaded':count===0?'Acoustic sample bundle unavailable. Reload the page and check js/samples.js.':'Some acoustic samples could not be loaded';}
 }catch(error){if(label)label.textContent='AUDIO · ERROR';throw error;}
}
async function start(kind){
 if(mode===kind||pendingMode===kind){
  const resume=kind==='listen'?(mode==='listen'?Math.max(firstStep,G.currentStep(track,(A.now()-startedAt)/stepDuration)+1):0):null;
  stop(kind==='listen'?'Paused':'Stopped');pausedStep=resume;syncTransport();return;
 }
 const resume=kind==='listen'&&soundLocked?(pausedStep??0):0;
 stop();const token=++playToken;pendingMode=kind;syncTransport();rememberDomain(track.domain);
 // Unlock Web Audio immediately on the gesture; resolve graph data concurrently.
 const lookup=lookupDomainData(),ageLookup=lookupAgeData();
 if(!soundLocked)setStatus('Finding domain sound…');
 try{
  const audio=readyAudio();
  if(!soundLocked){
   const [,data,age]=await Promise.all([audio,lookup,ageLookup]);
   if(token!==playToken)return;
   soundLocked=true;applySound(G.dnaSound(data,age));
  }else await audio;
 }catch(e){if(token===playToken){stop('Audio error');message(e.message||'Audio could not start.');}return;}
 if(token!==playToken)return;
 pendingMode=null;mode=kind;stepDuration=60/track.bpm/4;lastVisual=-99;firstStep=resume;nextStep=resume;startedAt=A.now()+.085-G.stepOffset(track,resume)*stepDuration;
 const bar=Math.floor((resume%(track.bars*16))/16);renderPattern(bar);$('barLabel').textContent='BAR '+(bar+1)+' / '+track.bars+' · 4/4';syncTransport();
 $('result').hidden=true;
 if(kind==='game'){game=new Game.GuidedChallenge(track.pattern);$('scoreboard').hidden=false;renderScore();renderGuided();return;}
 $('scoreboard').hidden=true;setStatus('Listening · loop');
 schedule();timer=setInterval(schedule,25);raf=requestAnimationFrame(frame);
}
async function strike(kind){
 if(mode==='listen'||pendingMode==='listen'||pausedStep!==null)stop('Free play');
 try{await readyAudio();}catch(e){message(e.message||'Audio could not start.');return;}
 A.hit(kind);flash(kind);
 if(mode==='game'&&game){const hit=game.hit(kind);renderScore();if(game.finished){finishGame();}else{renderGuided(hit.correct?'Waiting':'Try again');}}
 else if(mode==='idle')setStatus(names[kind]+' · free play');
}
async function share(){
 const url=new URL(location.href);url.searchParams.set('domain',track.domain);url.searchParams.delete('score');url.searchParams.delete('acc');url.searchParams.delete('mode');url.searchParams.set('sound',track.sound);if(game?.finished){const s=game.stats();url.searchParams.set('mode','guided-v2');url.searchParams.set('score',String(s.score));url.searchParams.set('acc',String(s.accuracy));}
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(url.href);message('Beat link copied. Challenge a friend!');return;}}
 catch{}
 const input=document.createElement('textarea');input.value=url.href;input.setAttribute('readonly','');input.style.cssText='position:fixed;left:0;top:0;opacity:0';document.body.append(input);input.select();let copied=false;try{copied=document.execCommand('copy');}catch{}input.remove();if(copied)message('Beat link copied. Challenge a friend!');else window.prompt('Copy your beat link:',url.href);
}
$('domainForm').addEventListener('submit',e=>{e.preventDefault();const selected=!$('domainSuggestions').hidden&&suggestionIndex>=0?suggestions[suggestionIndex]:$('domain').value;playDomain(selected);});
$('domain').addEventListener('focus',()=>showSuggestions(true));
$('domain').addEventListener('input',()=>{$('domainError').hidden=true;favicon($('searchFavicon'),null);showSuggestions();syncTransport();});
$('domain').addEventListener('keydown',e=>{
 if(e.key==='Escape'){closeSuggestions();return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();if($('domainSuggestions').hidden)showSuggestions(true);
  if(suggestions.length)selectSuggestion(e.key==='ArrowDown'?(suggestionIndex+1)%suggestions.length:(suggestionIndex<0?suggestions.length-1:(suggestionIndex-1+suggestions.length)%suggestions.length));
 }
});
$('domain').addEventListener('blur',()=>setTimeout(closeSuggestions,100));
document.querySelectorAll('[data-favicon]').forEach(img=>favicon(img,img.dataset.favicon));
document.querySelectorAll('[data-bar]').forEach(btn=>btn.addEventListener('click',()=>{if(mode!=='idle')return;renderPattern(Number(btn.dataset.bar));$('barLabel').textContent='BAR '+(displayBar+1)+' / '+track.bars+' · 4/4';}));
$('discoverRecommended').addEventListener('click',()=>{discoverMode='recommended';renderDiscover();});
$('discoverRecent').addEventListener('click',()=>{discoverMode='recent';renderDiscover();});
$('randomDomain').addEventListener('click',()=>{const options=recommended.filter(d=>d!==track?.domain);playDomain(options[Math.floor(Math.random()*options.length)]);});
$('checkDomainData')?.addEventListener('click',()=>{void lookupDomainData();void lookupAgeData();});
$('useGraphBeat').addEventListener('click',()=>{
 const sound=candidateSound();if((!latestData&&!latestAge)||sound===track.sound||rankLoading||ageLoading)return;
 stop('DNA beat ready');soundLocked=true;sharedSound=false;applySound(sound);$('incomingChallenge').hidden=true;
 const url=new URL(location.href);url.searchParams.set('domain',track.domain);url.searchParams.set('sound',sound);for(const key of ['mode','score','acc'])url.searchParams.delete(key);
 try{history.replaceState(null,'',url);}catch{}
});
$('listen').addEventListener('click',()=>start('listen'));$('play').addEventListener('click',()=>start('game'));$('share').addEventListener('click',share);
document.querySelectorAll('.drum').forEach(el=>{el.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();strike(el.dataset.instrument);});el.addEventListener('click',e=>{if(e.detail===0)strike(el.dataset.instrument);});});
document.querySelectorAll('[data-domain]').forEach(el=>el.addEventListener('click',()=>{playDomain(el.dataset.domain);}));
document.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)||e.target?.isContentEditable)return;const kind=keys[e.code];if(kind){e.preventDefault();strike(kind);}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(mode!=='idle'||pendingMode))stop('Paused · tab hidden');});
const params=new URLSearchParams(location.search),preset=params.get('domain')||'ahilinko.com';
const requestedSound=params.get('sound'),legacyChallenge=params.get('mode')==='guided-v2'&&!requestedSound;
const pin=G.validSound(requestedSound)?requestedSound:legacyChallenge?G.NAME_SOUND:null;
const validPreset=setTrack(preset,false,pin);if(!validPreset)setTrack('ahilinko.com',false);
const sharedScore=params.get('score'),sharedAcc=params.get('acc');if(validPreset&&pin&&params.get('mode')==='guided-v2'&&sharedScore!==null&&/^\d{1,5}$/.test(sharedScore)&&sharedAcc!==null&&/^\d{1,3}$/.test(sharedAcc)&&Number(sharedAcc)<=100){$('incomingChallenge').hidden=false;$('incomingChallenge').textContent='Friend’s challenge · '+Number(sharedScore).toLocaleString('en-US')+' points · '+Number(sharedAcc)+'% accuracy (shared, unverified). Can you beat it?';}
})();
