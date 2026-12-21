(function(){
'use strict';
const G=window.AhilinkoGenerator,A=window.AhilinkoAudio,Game=window.AhilinkoGame;
const $=id=>document.getElementById(id);
const keys={Space:'kick',KeyA:'snare',KeyW:'hat',KeyD:'crash'};
const names={hat:'HAT',snare:'SNARE',kick:'KICK',crash:'CRASH'};
const colors={hat:'var(--hat)',snare:'var(--snare)',kick:'var(--kick)',crash:'var(--crash)'};
let track,mode='idle',timer=null,raf=null,game=null,startedAt=0,stepDuration=0,nextStep=0,lastVisual=-99,playToken=0,feedbackTimer;const flashTimers={};let cells=[];
function bestScore(){try{return Number(localStorage.getItem('ahilinko:best:v1:'+track.domain)||0)||0;}catch{return 0;}}
function saveBest(score){try{localStorage.setItem('ahilinko:best:v1:'+track.domain,String(Math.max(score,bestScore())));}catch{}}
function message(text){$('feedback').textContent=text;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>$('feedback').textContent='',4000);}
function setStatus(text){$('stageStatus').textContent=text;}
function flash(kind){const stick=document.querySelector('.stick-'+(kind==='snare'?'left':'right'));if(stick){stick.classList.remove('strike');void stick.offsetWidth;stick.classList.add('strike');}const el=document.querySelector('.drum[data-instrument="'+kind+'"]');if(!el)return;el.classList.add('active');clearTimeout(flashTimers[kind]);flashTimers[kind]=setTimeout(()=>el.classList.remove('active'),130);}
function renderPattern(){
 const target=$('steps');target.replaceChildren();cells=[];
 function el(cls,text){const x=document.createElement('div');x.className=cls;if(text)x.textContent=text;return x;}
 target.append(el('step-label',''));for(let i=0;i<16;i++)target.append(el('step-number',i%4===0?String(i/4+1):'·'));
 for(const kind of G.instruments){target.append(el('step-label',names[kind]));const row=[];for(let i=0;i<16;i++){const item=el('step'+(i%4===0?' beat':'')+(track.pattern[kind].includes(i)?' on':''));item.style.setProperty('--instrument',colors[kind]);item.title=names[kind]+' · step '+(i+1)+(track.pattern[kind].includes(i)?' · hit':'');target.append(item);row.push(item);}cells.push(row);}
}
function visualStep(step){for(const row of cells)for(let i=0;i<row.length;i++)row[i].classList.toggle('current',i===step);}
function renderScore(){if(!game)return;const s=game.stats();$('accuracy').textContent=s.accuracy+'%';$('score').textContent=s.score;$('combo').textContent=s.combo+'×';$('best').textContent=bestScore()||'—';}
function stop(text='Ready to play'){
 playToken++;clearInterval(timer);cancelAnimationFrame(raf);timer=null;raf=null;mode='idle';visualStep(-1);$('listenText').textContent='Listen';$('playText').textContent='Play challenge';$('listen').setAttribute('aria-pressed','false');$('play').setAttribute('aria-pressed','false');setStatus(text);
}
function setTrack(value,updateUrl=true){
 let generated;try{generated=G.generate(value);}catch(e){$('domainError').textContent=e.message;$('domainError').hidden=false;return false;}
 stop();game=null;track=generated;$('domainError').hidden=true;$('domain').value=track.domain;$('trackDomain').textContent=track.domain;$('styleName').textContent=track.style.toUpperCase();$('bpmLabel').replaceChildren(document.createTextNode(track.bpm+' '));const s=document.createElement('small');s.textContent='BPM';$('bpmLabel').append(s);$('scoreboard').hidden=true;$('result').hidden=true;$('incomingChallenge').hidden=true;$('feedback').textContent='';renderPattern();
 if(updateUrl){const url=new URL(location.href);url.searchParams.set('domain',track.domain);url.searchParams.delete('score');url.searchParams.delete('acc');try{history.replaceState(null,'',url);}catch{}}
 return true;
}
function finishGame(){
 const s=game.finish();saveBest(s.score);stop('Challenge complete');renderScore();$('result').hidden=false;$('result').textContent='Challenge complete · '+s.hitCount+'/'+game.targets.length+' hits · '+s.extra+' extra · best combo '+s.maxCombo+'×. Try again or share this beat.';
}
function schedule(){
 const now=A.now();while(startedAt+nextStep*stepDuration<now+.09){
  if(mode==='game'&&nextStep>=32)break;
  const t=startedAt+nextStep*stepDuration;
  if(nextStep<0){if(nextStep%4===0)A.hit('click',t,nextStep===-16?1.3:1);}
  else if(mode==='listen'){
   const step=nextStep%16;for(const kind of G.instruments)if(track.pattern[kind].includes(step))A.hit(kind,t,kind==='hat'&&step%4!==0?.65:1);
  }else if(mode==='game'&&nextStep%4===0)A.hit('click',t,nextStep%16===0?1.3:1);
  nextStep++;
 }
}
function frame(){
 if(mode==='idle')return;
 const elapsed=A.now()-startedAt,absolute=Math.floor(elapsed/stepDuration+.0001);
 if(mode==='game'&&elapsed>32*stepDuration+game.window){finishGame();return;}
 if(absolute!==lastVisual){lastVisual=absolute;if(absolute<0){visualStep(-1);setStatus('Get ready · '+Math.ceil(-absolute/4));}
  else if(mode==='listen'||absolute<32){const step=absolute%16;visualStep(step);if(mode==='listen')for(const kind of G.instruments)if(track.pattern[kind].includes(step))flash(kind);if(mode==='game'&&absolute%16===0)setStatus('Bar '+(Math.floor(absolute/16)+1)+' / 2 · follow the grid');}
  else visualStep(-1);
 }
 if(mode==='game'&&elapsed>=0){game.expire(elapsed);renderScore();}
 raf=requestAnimationFrame(frame);
}
async function start(kind){
 if(mode===kind){stop('Stopped');return;}
 stop();const token=++playToken;
 try{await A.ready();}catch(e){if(token===playToken)message(e.message||'Audio could not start.');return;}
 if(token!==playToken)return;
 mode=kind;stepDuration=60/track.bpm/4;lastVisual=-99;nextStep=kind==='game'?-16:0;startedAt=A.now()+.085+(kind==='game'?16*stepDuration:0);
 $('result').hidden=true;
 if(kind==='game'){game=new Game.Challenge(track.pattern,track.bpm);$('scoreboard').hidden=false;renderScore();$('playText').textContent='Stop challenge';$('play').setAttribute('aria-pressed','true');setStatus('Get ready · 4');}
 else{$('scoreboard').hidden=true;$('listenText').textContent='Stop';$('listen').setAttribute('aria-pressed','true');setStatus('Listening · loop');}
 schedule();timer=setInterval(schedule,25);raf=requestAnimationFrame(frame);
}
async function strike(kind){
 try{await A.ready();}catch(e){message(e.message||'Audio could not start.');return;}
 A.hit(kind);flash(kind);
 if(mode==='game'&&game){const elapsed=A.now()-startedAt;if(elapsed>=-game.window&&elapsed<32*stepDuration+game.window){const hit=game.hit(kind,elapsed);setStatus(hit.label);renderScore();}}
 else if(mode==='idle')setStatus(names[kind]+' · free play');
}
async function share(){
 const url=new URL(location.href);url.searchParams.set('domain',track.domain);url.searchParams.delete('score');url.searchParams.delete('acc');if(game?.finished){const s=game.stats();url.searchParams.set('score',String(s.score));url.searchParams.set('acc',String(s.accuracy));}
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(url.href);message('Beat link copied. Challenge a friend!');return;}}
 catch{}
 const input=document.createElement('textarea');input.value=url.href;input.setAttribute('readonly','');input.style.cssText='position:fixed;left:0;top:0;opacity:0';document.body.append(input);input.select();let copied=false;try{copied=document.execCommand('copy');}catch{}input.remove();if(copied)message('Beat link copied. Challenge a friend!');else window.prompt('Copy your beat link:',url.href);
}
$('domainForm').addEventListener('submit',e=>{e.preventDefault();if(setTrack($('domain').value))start('listen');});
$('listen').addEventListener('click',()=>start('listen'));$('play').addEventListener('click',()=>start('game'));$('share').addEventListener('click',share);
$('volume').addEventListener('input',e=>A.setVolume(Number(e.target.value)/100));
document.querySelectorAll('.drum').forEach(el=>{el.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();strike(el.dataset.instrument);});el.addEventListener('click',e=>{if(e.detail===0)strike(el.dataset.instrument);});});
document.querySelectorAll('[data-domain]').forEach(el=>el.addEventListener('click',()=>{if(setTrack(el.dataset.domain))start('listen');}));
document.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)||e.target?.isContentEditable)return;const kind=keys[e.code];if(kind){e.preventDefault();strike(kind);}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode!=='idle')stop('Paused · tab hidden');});
const preset=new URLSearchParams(location.search).get('domain')||'ahilinko.com';if(!setTrack(preset,false))setTrack('ahilinko.com',false);
const params=new URLSearchParams(location.search);const sharedScore=params.get('score'),sharedAcc=params.get('acc');if(sharedScore!==null&&/^\d{1,5}$/.test(sharedScore)&&sharedAcc!==null&&/^\d{1,3}$/.test(sharedAcc)&&Number(sharedAcc)<=100){$('incomingChallenge').hidden=false;$('incomingChallenge').textContent='Friend’s challenge · '+Number(sharedScore).toLocaleString('en-US')+' points · '+Number(sharedAcc)+'% accuracy (shared, unverified). Can you beat it?';}
})();
