(function(){
'use strict';
const G=window.AhilinkoGenerator,A=window.AhilinkoAudio,Game=window.AhilinkoGame;
const $=id=>document.getElementById(id);
const S=window.AhilinkoStats.createClient();let statsToken=0,roundStarted=0,roundSession=null,completedRound=null;
const keys={Space:'kick',KeyA:'snare',KeyW:'hat',KeyD:'crash'};
const names={hat:'HAT',snare:'SNARE',kick:'KICK',crash:'CRASH'};
const keyLabels={hat:'W',snare:'A',kick:'SPACE',crash:'D'};
const colors={hat:'var(--hat)',snare:'var(--snare)',kick:'var(--kick)',crash:'var(--crash)'};

let track,mode='idle',pendingMode=null,pausedStep=null,firstStep=0,timer=null,raf=null,game=null,startedAt=0,stepDuration=0,nextStep=0,lastVisual=-99,playToken=0,feedbackTimer;const flashTimers={};let cells=[],displayBar=0;
const examples=["drummersurvival.com","alexakhilova.com","seobaza.com.ua","eproves.com","corydo.com","motsac.com","whatsuits.me","google.com","ahrefs.com"];
const recommended=["github.com","youtube.com","wikipedia.org","reddit.com","spotify.com","semrush.com","stackoverflow.com","cloudflare.com"];
let discoverMode=S.enabled?'trending':'recommended',sessionRecents=[],discoveryToken=0,globalDiscover=[];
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
 const isRecent=discoverMode==='recent',global=['trending','new'].includes(discoverMode),domains=isRecent?recentDomains():global?globalDiscover:recommended;
 $('discoverRecommended').hidden=S.enabled;$('discoverTrending').hidden=!S.enabled;$('discoverNew').hidden=!S.enabled;
 for(const [id,name] of [['discoverRecommended','recommended'],['discoverRecent','recent'],['discoverTrending','trending'],['discoverNew','new']])$(id).setAttribute('aria-pressed',String(discoverMode===name));
 $('discoverEmpty').hidden=domains.length>0;$('discoverEmpty').textContent=global?'No domains available yet.': 'No domains played yet. Start a beat to build your history.';$('discoverNote').textContent=isRecent?'Saved on this browser only.':global?'Based on actual recorded plays.':'A curated selection, not a live ranking.';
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
async function selectDiscover(name){
 discoverMode=name;globalDiscover=[];const token=++discoveryToken;renderDiscover();
 if(['trending','new'].includes(name)){const data=await S.discover(name);if(token!==discoveryToken)return;globalDiscover=(data?.domains||[]).filter(d=>typeof d==='string');renderDiscover();}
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
 const playing=mode==='game'||pendingMode==='game';$('play').setAttribute('aria-pressed',String(playing));$('playText').textContent=playing?'Stop challenge':'60s Challenge';
}
const rankFormat=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
function renderStats(data=null){
 const local=S.local(track.domain);
 $('globalRank').textContent=data?.rank?'#'+rankFormat(data.rank):'—';
 $('uniquePlayers').textContent=data?rankFormat(data.uniquePlayers):'—';
 $('totalPlays').textContent=data?rankFormat(data.totalPlays):'—';
 $('worldRecord').textContent=data?.worldRecord!=null?rankFormat(data.worldRecord):'—';
 $('personalBest').textContent=local.best===null?'—':rankFormat(local.best);
 const rows=$('topPlayers');rows.replaceChildren();
 for(const [i,player] of (data?.topPlayers||[]).slice(0,5).entries()){
  const tr=document.createElement('tr');
  for(const value of [i+1,player.country||'—',player.city||'—',rankFormat(player.score)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}rows.append(tr);
 }
 $('leaderboardEmpty').hidden=rows.children.length>0;
 $('leaderboardEmpty').textContent=data?'No completed rounds yet.':'Global results unavailable.';
 $('statsStatus').textContent=data?'Global game statistics.':(S.enabled?'Global stats unavailable.':'Global stats not connected.')+' This device: '+rankFormat(local.plays)+' plays.';
}
let statsDomain=null,statsData=null;
async function refreshStats(){
 const token=++statsToken,domain=track.domain;if(statsDomain!==domain){statsDomain=domain;statsData=null;}renderStats(statsData);
 const data=await S.domain(domain);if(token===statsToken&&track.domain===domain){statsData=data;renderStats(data);}
}
function renderScore(){
 if(!game)return;const s=game.stats();$('accuracy').textContent=s.accuracy+'%';$('score').textContent=s.score;$('combo').textContent=s.combo+'×';$('best').textContent=game.finished?'0s':Math.max(0,Math.ceil(60-(A.now()-roundStarted)))+'s';
}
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
 $('barLabel').textContent='BAR '+(group.bar+1)+' / '+track.bars+' · 60S CHALLENGE';
}
function stop(text='Ready to play'){
 playToken++;pendingMode=null;pausedStep=null;A.cancelAuto();clearInterval(timer);cancelAnimationFrame(raf);timer=null;raf=null;mode='idle';visualStep(-1);syncBarControls();$('barLabel').textContent=track?'BAR '+(displayBar+1)+' / '+track.bars+' · 4/4':'4 BARS · 4/4';syncTransport();setStatus(text);
}
function renderSound(){
 A.setKit?.('n');$('kit').dataset.era='n';
 $('styleName').textContent=track.style.toUpperCase();$('bpmLabel').replaceChildren(document.createTextNode(track.bpm+' '));const small=document.createElement('small');small.textContent='BPM';$('bpmLabel').append(small);
}
function setTrack(value,updateUrl=true){
 let generated;try{generated=G.generate(value);}catch(e){$('domainError').textContent=e.message;$('domainError').hidden=false;return false;}
 stop();game=null;roundSession=null;completedRound=null;track=generated;$('insightDomain').textContent=track.domain;renderDiscover();void refreshStats();$('domainError').hidden=true;$('domain').value=track.domain;$('trackDomain').textContent=track.domain;favicon($('trackFavicon'),track.domain);favicon($('searchFavicon'),track.domain);renderSound();$('scoreboard').hidden=true;$('result').hidden=true;$('recordForm').hidden=true;$('incomingChallenge').hidden=true;$('feedback').textContent='';renderPattern(0);$('barLabel').textContent='BAR 1 / '+track.bars+' · 4/4';syncTransport();
 if(updateUrl){const url=new URL(document.baseURI||location.href);url.search='';url.searchParams.set('domain',track.domain);try{history.replaceState(null,'',url);}catch{}}
 return true;
}
function finishGame(){
 if(mode!=='game'||!game||game.finished)return;
 const s=game.finish();S.saveBest(track.domain,s.score);completedRound={session:roundSession,events:game.events.slice(),domain:track.domain,score:s.score};stop('Challenge complete');renderScore();void refreshStats();
 $('result').hidden=false;$('result').textContent='60-second challenge complete · '+s.score+' points · '+s.hitCount+' correct · '+s.extra+' wrong.';
 $('recordForm').hidden=!S.enabled;$('publishButton').disabled=false;
}
function tickRound(){if(mode!=='game'||!game)return;if(A.now()-roundStarted>=60)finishGame();else renderScore();}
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
 const continuing=kind==='listen'&&pausedStep!==null,resume=continuing?pausedStep:0;
 stop();const token=++playToken;pendingMode=kind;syncTransport();rememberDomain(track.domain);
 try{await readyAudio();}catch(e){if(token===playToken){stop('Audio error');message(e.message||'Audio could not start.');}return;}
 if(token!==playToken)return;
 const domain=track.domain;
 if(!continuing){const session=S.play(domain,kind==='game'?'challenge':'listen');if(kind==='game')roundSession=session;void session.remote.then(()=>{if(track.domain===domain){void refreshStats();if(['trending','new'].includes(discoverMode))void selectDiscover(discoverMode);}});}
 if(kind==='game'){completedRound=null;$('recordForm').hidden=true;}
 pendingMode=null;mode=kind;stepDuration=60/track.bpm/4;lastVisual=-99;firstStep=resume;nextStep=resume;startedAt=A.now()+.085-G.stepOffset(track,resume)*stepDuration;
 const bar=Math.floor((resume%(track.bars*16))/16);renderPattern(bar);$('barLabel').textContent='BAR '+(bar+1)+' / '+track.bars+' · 4/4';syncTransport();
 $('result').hidden=true;
 if(kind==='game'){game=new Game.MinuteChallenge(track.pattern);roundStarted=A.now();$('scoreboard').hidden=false;renderScore();renderGuided();timer=setInterval(tickRound,100);return;}
 $('scoreboard').hidden=true;setStatus('Listening · loop');
 schedule();timer=setInterval(schedule,25);raf=requestAnimationFrame(frame);
}
async function strike(kind){
 const activeGame=mode==='game'?game:null,hitAt=A.now();
 if(mode==='listen'||pendingMode==='listen'||pausedStep!==null)stop('Free play');
 try{await readyAudio();}catch(e){message(e.message||'Audio could not start.');return;}
 A.hit(kind);flash(kind);
 if(mode==='game'&&game&&game===activeGame){if(A.now()-roundStarted>=60){finishGame();return;}const hit=game.hit(kind,Math.max(0,Math.floor((hitAt-roundStarted)*1000)));renderScore();renderGuided(hit.correct?'Waiting':'Try again');}
 else if(mode==='idle')setStatus(names[kind]+' · free play');
}
async function share(){
 const url=new URL(document.baseURI||location.href);url.search='';url.searchParams.set('domain',track.domain);if(completedRound?.domain===track.domain){url.searchParams.set('mode','minute-v1');url.searchParams.set('score',String(completedRound.score));}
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
$('discoverRecommended').addEventListener('click',()=>selectDiscover('recommended'));
$('discoverRecent').addEventListener('click',()=>selectDiscover('recent'));
$('discoverTrending').addEventListener('click',()=>selectDiscover('trending'));
$('discoverNew').addEventListener('click',()=>selectDiscover('new'));
$('randomDomain').addEventListener('click',()=>{const options=(globalDiscover.length?globalDiscover:recommended).filter(d=>d!==track?.domain);if(options.length)playDomain(options[Math.floor(Math.random()*options.length)]);});
const countries='AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
const displayNames=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null;
for(const code of countries.sort((a,b)=>(displayNames?.of(a)||a).localeCompare(displayNames?.of(b)||b))){const option=document.createElement('option');option.value=code;option.textContent=displayNames?.of(code)||code;$('recordCountry').append(option);}
$('publishScore').addEventListener('submit',async e=>{
 e.preventDefault();const round=completedRound;if(!round||round.domain!==track.domain)return;
 $('publishButton').disabled=true;const result=await S.publish(round.session,round.events,$('recordCountry').value,$('recordCity').value.trim());
 if(completedRound!==round)return;
 if(result?.ok){$('recordForm').hidden=true;message('Score submitted.');void refreshStats();}
 else{$('publishButton').disabled=false;message('Score not submitted. Your personal best is saved locally.');}
});
$('listen').addEventListener('click',()=>start('listen'));$('play').addEventListener('click',()=>start('game'));$('share').addEventListener('click',share);
document.querySelectorAll('.drum').forEach(el=>{el.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();strike(el.dataset.instrument);});el.addEventListener('click',e=>{if(e.detail===0)strike(el.dataset.instrument);});});
document.querySelectorAll('button[data-domain]').forEach(el=>el.addEventListener('click',()=>{playDomain(el.dataset.domain);}));
document.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)||e.target?.isContentEditable)return;const kind=keys[e.code];if(kind){e.preventDefault();strike(kind);}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(mode!=='idle'||pendingMode))stop('Paused · tab hidden');});
const params=new URLSearchParams(location.search),preset=params.get('domain')||document.body?.dataset?.domain||'ahilinko.com';
const validPreset=setTrack(preset,false);if(!validPreset)setTrack('ahilinko.com',false);
const sharedScore=params.get('score');
if(validPreset&&params.get('mode')==='minute-v1'&&sharedScore!==null&&/^\d{1,4}$/.test(sharedScore)&&Number(sharedScore)<=1500){$('incomingChallenge').hidden=false;$('incomingChallenge').textContent='Friend’s 60-second score · '+Number(sharedScore)+' points (shared, unverified). Can you beat it?';}
if(S.enabled)void selectDiscover(discoverMode);
})();
