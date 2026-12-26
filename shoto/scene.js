(() => {
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const $stage=$('#stage'),cover=$('#cover'),read=$('#detail'),title=$('#topic'),back=$('#back'),intro=$('#intro');
const {sections,tracks}=window.SHOTO;
const mobile=window.shotoMobile;
function showImage(image){
 if(image?.dataset.src){image.src=image.dataset.src;delete image.dataset.src}
}

const restart=$('.restart');
function menuArt(){
 showImage($('.front .base'));showImage($('#name img'))
}
// Leave the first round trip to the cover, styles and controls.
const posterReady=new Image();
posterReady.onload=posterReady.onerror=menuArt;
posterReady.src=$('#intro video').poster;
function syncReplay(){
 const hidden=!intro.hidden||busy||active!==-1||cover.hidden;
 restart.hidden=hidden;
 restart.disabled=hidden;
 const test=$('.test-replay');
 if(test)test.hidden=hidden
}
const less=window.shotoMotion, ease='cubic-bezier(.16,.9,.24,1)';
const svg=(node,tag,props)=>{
 const v=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(props))v.setAttribute(key,value);
 node.appendChild(v);return v
};
let seed=61722;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
function stroke(btn){
 const paper=btn.querySelector('.stripe svg');
 const line=(bottom=false)=>{
 let a=[];for(let i=0;i<180;i++){
 const x=i/180,y=bottom?90-x*7:12-x*7;
 a.push([+(x*537+16+rand()*12+(bottom?-11:0)).toFixed(2),+(y+rand()*4+(rand()<.09?rand()*8:0)).toFixed(2)])}
 return a
 };
 const top=line(),bot=line(true);
 const edge=(right=false)=>Array.from({length:48},(_,j)=>{
 const x=right?528:28,y=j*1.57;
 return [Math.round(x+(right?1:-1)*(rand()**3*42-6)-y*.2),Math.round(y+(right?7:14))]
 });
 const path=[...top,...edge(true),...bot.reverse(),...edge().reverse()];
 svg(paper,'polygon',{points:path.map(a=>a.join(',')).join(' ')});
 for(let i=0;i<32;i++){
 let x=rand()*534,y=(rand()<.5?12:91)-x*.014+rand()*15-8;
 svg(paper,'path',{d:'M'+x+' '+y+'l'+Math.round(13+rand()*51)+' -2 -32 3Z'});
 }
}
for(const [i,s] of sections.entries()){
 const btn=document.createElement('button');
 btn.type='button';btn.className='entry';btn.style.setProperty('--step',i);
 btn.innerHTML='<span class="stripe"><svg viewBox="0 0 570 105" preserveAspectRatio="none"></svg></span><svg class="arrow" aria-hidden="true"><use href="#cursor"/></svg><i>0'+(i+1)+'</i><span class="word"></span>';
 btn.querySelector('.word').textContent=s.name;
 stroke(btn);
 $('#choices').appendChild(btn);
 btn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select(i)});
 btn.addEventListener('focus',()=>select(i));
 btn.addEventListener('click',()=>{select(i);switchTo(i)});
}
for(let i=0;i<220;i++){
 const top=i<53,x=top?rand()*154:rand()*510,y=top?rand()*87:457+148*rand()-x*.19;
 const p=svg($('.flecks'),'ellipse',{cx:x,cy:y,rx:rand()**4*3+.4,ry:rand()**4*1.7+.3,fill:'#42160a',opacity:rand()*.8,transform:'rotate(-28 '+x+' '+y+')'});
}
let selected=0,active=-1,busy=false;
const entries=all('.entry'),poses=all('.pose');
function select(n,focus=false){
 selected=(n+3)%3;
 entries.forEach((el,i)=>{el.classList.toggle('selected',i===selected);el.tabIndex=i===selected?0:-1});
 if(focus)entries[selected].focus({preventScroll:true})
}
select(0);
const motion=(el,steps,duration,delay=0,easing=ease)=>less.matches?null:el.animate(steps,{duration,delay,easing,fill:'backwards'});
function showCover(focus){
 menuArt();
 cover.hidden=false;read.hidden=back.hidden=true;
 $stage.classList.remove('read','look');$('.player').inert=false;
 entries.forEach((el,i)=>motion(el,[{translate:'-140% 0'},{translate:'0 0'}],445,i*58+45));
 motion($('h1'),[{scale:'1.7',opacity:0,rotate:'-7deg'},{scale:'1',opacity:1,rotate:'0deg'}],350);
 all('#facts dl').forEach((row,i)=>motion(row,[{translate:'-22% 0',opacity:0},{translate:'0 0',opacity:1}],300,125+i*58));
 if(focus)select(selected,true)
}
const readCue=$('#readCue'),copyPanel=$('#story');
readCue.addEventListener('click',()=>{
 const max=copyPanel.scrollHeight-copyPanel.clientHeight;
 if(max<=2)return;
 const prev=copyPanel.scrollTop,h=copyPanel.clientHeight;
 let next=prev+h-parseFloat(getComputedStyle(copyPanel).lineHeight)*1.4;
 for(const item of Array.from(copyPanel.children)){
  const newParagraph=item.offsetTop-copyPanel.firstElementChild.offsetTop;
  if(newParagraph-prev>h*.58&&newParagraph-prev<h-6){next=newParagraph;break}
 }
 const dest=prev>=max-2?0:Math.max(prev+1,Math.min(max,next));
 copyPanel.scrollTo({top:dest,behavior:less.matches?'instant':'smooth'});
});
function fadeStory(){
 const panel=$('#story');
 // Translated paragraphs temporarily extend scrollHeight during their entrance.
 // Compare the untransformed text boxes so a short chapter never shows a false fade.
 const first=panel.firstElementChild,last=panel.lastElementChild;
 const extent=first&&last ? last.offsetTop-first.offsetTop+last.offsetHeight+parseFloat(getComputedStyle(last).marginBottom) : 0;
 const more=extent-panel.scrollTop>panel.clientHeight+2;
 panel.classList.toggle('more',more);
 const overflow=extent>panel.clientHeight+2;
 panel.tabIndex=overflow?0:-1;
 panel.classList.toggle('scrollable',overflow);
 readCue.hidden=!panel.clientHeight;
 const backToStart=overflow&&!more;
 readCue.disabled=!overflow;
 readCue.classList.toggle('rewind',backToStart);
 const label=overflow?(backToStart?'В начало текста':'Читать дальше'):'Текст целиком на экране';
 if(readCue.title!==label){readCue.title=label;readCue.setAttribute('aria-label',label)}
 const ratio=overflow?Math.max(0,Math.min(1,panel.scrollTop/(extent-panel.clientHeight))):1;
 readCue.querySelector('.cueLine').style.strokeDashoffset=100*(1-ratio);
 
}
$('#story').addEventListener('scroll',fadeStory,{passive:true});
new ResizeObserver(fadeStory).observe($('#story'));
document.fonts.ready.then(fadeStory);
function showDetail(n,focus){
 const data=sections[n];
 cover.hidden=true;read.hidden=back.hidden=false;
 $('.player').inert=n!==0; $stage.classList.add('read'); $stage.classList.toggle('look',n===0);

 title.textContent=data.name;$('#page').textContent='0'+(n+1)+' / 03';
 const text=$('#story');text.replaceChildren(...data.paragraphs.map(t=>{let p=document.createElement('p');p.textContent=t;return p}));
 text.scrollTo({top:0,behavior:'instant'});fadeStory();
 $('#nextPage span').textContent=sections[(n+1)%3].name;
 if(!crossing||crossing.a<0)motion($('.inkwell'),[matchMedia('(max-aspect-ratio:4/5)').matches?{translate:'0 22%'}:{translate:'-52% 0'},{translate:'0 0'}],520);
 motion($('article'),[{translate:'-11%',opacity:0},{translate:'0',opacity:1}],490,58);
 Array.from(text.children).forEach((p,i)=>motion(p,[{translate:'0 .95em',opacity:0},{translate:'0 0',opacity:1}],366,i*59+123));
 const finish=text.lastElementChild?.getAnimations()[0];
 if(finish)finish.finished.then(fadeStory,()=>{});
 if(focus)title.focus({preventScroll:true})
}
// Each directed edge has a dedicated clip. The resting portraits are its keyframes.

const beatFrame=()=>new Promise(ok=>requestAnimationFrame(ok));
const bridge=$('#gestureLayer'), brush=$('#gestureFilm');
const clips=Array.from(document.querySelectorAll('.takeBank video'));
const loops=poses.map(p=>p.querySelector('video'));
const names=['home','look','rebel','bio'];
// Use hardware-composited, pre-matted cels where per-pixel VP9 alpha is supported.
// On iOS and in single-file exports, fall back to self-contained H.264 plus the shader.
const nativeInk=/^(?:https?:)$/.test(location.protocol)&&!/(iPhone|iPad|iPod)/i.test(navigator.userAgent)&&
 /Chrome\/|Firefox\//.test(navigator.userAgent)&&!!clips[0].canPlayType('video/webm;codecs="vp9"')&&
 clips[0].getAttribute('data-file')?.startsWith('assets/');
const isInk=v=>v.classList.contains('alphaCel');
function preferMP4(v){
 if(!isInk(v)||!v.dataset.original)return false;
 if(v.src.startsWith('blob:'))URL.revokeObjectURL(v.src);
 v.closest('.pose')?.classList.remove('moving');
 v.classList.remove('alphaCel','movieArt');
 v.removeAttribute('data-file');
 if(window.origin==='null'&&/^https?:/.test(location.protocol))v.crossOrigin='anonymous';
 v.preload='auto';v.muted=true;
 v.src=v.dataset.original;
 return true
}
if(nativeInk){
 for(const v of [...clips,...loops]){
  const file=v.getAttribute('data-file');
  v.dataset.original=file;
  v.dataset.file=file.replace(/\.mp4$/,'.webm?v=17');
  v.classList.add('alphaCel');
  if(v.classList.contains('filmSrc'))v.classList.add('movieArt');
  v.addEventListener('error',()=>{
   // The active gesture owns retries, including switching compositors.
   if(v!==flight&&preferMP4(v)&&currentMovie===v)playTake(loops.indexOf(v)-1)
  },{once:true});
 }
}
const limit01=v=>Math.min(1,Math.max(0,v));
let onScreen=true;
let queued=null,phase=0,currentMovie=null,flight=null,idle=null;
function warm(v,how='auto'){
 if(v.dataset.file&&!v.hasAttribute('src')){
  const src=v.dataset.file;
  if(!isInk(v)&&window.origin==='null'&&src.startsWith('assets/'))v.crossOrigin='anonymous';
  v.preload=how;v.muted=true;v.src=src;
  v.removeAttribute('data-file');
 }else if(v.preload!==how&&how==='auto')v.preload=how
}
function cue(v,how='auto'){
 if(!v||v===currentMovie||v===flight||!v.paused)return;
 if(clips.includes(v)&&prepareCut(v))return;
 warm(v,how);
 if(v.readyState>=1&&v.currentTime>.006&&!v.seeking)v.currentTime=0
}
const net=navigator.connection;
const economical=!!net?.saveData||/^(slow-2g|2g|3g)$/.test(net?.effectiveType||'')||
 (net?.downlink>0&&net.downlink<4);
function buffered(v){
 if(!v?.buffered.length||!Number.isFinite(v.duration))return false;
 return v.buffered.end(v.buffered.length-1)>=v.duration-.12
}
function picture(i){
 const img=poses[i+1].querySelector('.base');
 img.fetchPriority='high';showImage(img)
}
// A partly buffered 1.5 s movement should never be cut into separate stills.
// Keep these short files locally once requested. The long loops still stream.
const cuts=new Map();
let speculative=null;
function prepareCut(v){
 if(!v.dataset.file?.startsWith('assets/')||!window.fetch||!window.URL?.createObjectURL)return null;
 if(cuts.has(v))return cuts.get(v);
 const src=v.dataset.file;
 if(speculative&&speculative.video!==v)speculative.abort.abort();
 const abort=new AbortController();
 speculative={video:v,abort};
 const timer=setTimeout(()=>abort.abort(),9000);
 const job=fetch(src,{signal:abort.signal,priority:'high'}).then(response=>{
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.blob()
 }).then(blob=>{
  if(v.dataset.file===src){
   v.dataset.file=URL.createObjectURL(blob);
   warm(v)
  }
 }).catch(()=>{
  if(v.dataset.file===src&&(!abort.signal.aborted||flight===v))warm(v)
 }).finally(()=>{clearTimeout(timer);cuts.delete(v);if(speculative?.video===v)speculative=null});
 cuts.set(v,job);
 return job
}
let riverTimer;
function startRiver(){
 clearTimeout(riverTimer);
 if(!riverTimer)return;
 riverTimer=0;
 window.shotoRiver()
}
function prefetch(n){
 if(less.matches||n<0||!intro.hidden||busy||active!==-1)return;
 cue(directClip(-1,n));
}
entries.forEach((e,i)=>{
 let hint;
 e.addEventListener('pointerenter',()=>{hint=setTimeout(()=>prefetch(i),100)});
 e.addEventListener('pointerleave',()=>clearTimeout(hint));
 e.addEventListener('pointerdown',()=>prefetch(i),{passive:true});
});
function stopTake(){
 ++phase;
 const old=idle;
 idle=null;currentMovie=null;
 if(!old)return;
 old.dispose();
 old.video.pause()
}
async function runFilm(v){
 try{v.muted=true;await v.play();return true}catch{return false}
}
function playTake(n){
 stopTake();
 const pose=poses[n+1],video=loops[n+1],canvas=isInk(video)?null:pose.querySelector('canvas'),id=phase;
 picture(n);
 if(less.matches){pose.classList.remove('moving');return}
 if(n<1&&!riverTimer){
  riverTimer=setTimeout(startRiver,4100)
 }
 warm(video);
 currentMovie=video;video.loop=true;video.playbackRate=1;
 if(!video.seeking&&video.currentTime>.006)video.currentTime=0;
 let handle=0,raf=0,heartbeat=0,last=-1,primed=false,request=0;
 let lastTime=-1,stoppedAt=performance.now(),retries=0,paintedAt=0;
 let progressAt=stoppedAt;
 const progress=()=>{
  progressAt=performance.now();
  if(n<1&&primed&&buffered(video))startRiver()
 };
 video.addEventListener('progress',progress);
 const owns=()=>phase===id&&currentMovie===video;
 const awake=()=>owns()&&onScreen&&!document.hidden&&intro.hidden&&!less.matches;
 const cancel=()=>{
  if(handle)video.cancelVideoFrameCallback?.(handle);
  cancelAnimationFrame(raf);clearTimeout(heartbeat);
  handle=raf=heartbeat=0;
 };
 function showFrame(){
  if(!awake()||video.paused||video.seeking||video.readyState<2)return;
  if(!primed&&!video.currentTime)return;
  const t=video.currentTime;
  if(last>=0&&Math.abs(last-t)<.001)return;
  if(canvas&&!window.shotoKey(video,canvas))return;
  last=t;paintedAt=performance.now();
  if(!pose.classList.contains('moving'))pose.classList.add('moving');
  if(!primed){
   primed=true;
   if(n<1&&buffered(video))startRiver();
   if(!busy)primeLinks(n)
  }
 }
 function draw(){
  handle=raf=0;
  if(!awake())return;
  showFrame();
  if(canvas&&video.requestVideoFrameCallback)handle=video.requestVideoFrameCallback(draw);
  else if(canvas||!primed)raf=requestAnimationFrame(draw)
 }
 function start(){
  if(!awake())return;
  const key=++request;
  stoppedAt=performance.now();
  runFilm(video).then(ok=>{
   if(!owns()||request!==key)return;
   if(ok&&awake())showFrame()
  });
  schedule()
 }
 function schedule(){
  if(!awake())return;
  if(!handle&&!raf&&(canvas||!primed))raf=requestAnimationFrame(draw);
  clearTimeout(heartbeat);
  heartbeat=setTimeout(check,canvas?235:520)
 }
 function check(){
  heartbeat=0;
  if(!awake())return;
  const now=performance.now(),t=video.currentTime;
  if(lastTime!==t){lastTime=t;stoppedAt=now;retries=0}
  // A hidden tab, a system pause or decoder eviction may not dispatch playing again.
  // A new load discards the bytes already received. Buffering is not a decoder fault.
  const waiting=video.readyState<3&&now-progressAt<4500;
  if(video.paused||video.ended||video.error||(!waiting&&now-stoppedAt>2400)){
   if(retries<3){
    retries++;
    if(video.error||retries===3){
     if(preferMP4(video)){playTake(n);return}
     pose.classList.remove('moving');
     primed=false;last=-1;progressAt=now;
     video.load()
    }
    start();return
   }
  }
  if(!primed||(canvas&&now-paintedAt>205)){
   showFrame();
   if(handle&&canvas){video.cancelVideoFrameCallback?.(handle);handle=0}
  }
  schedule()
 }
 idle={video,cancel,dispose(){cancel();video.removeEventListener('progress',progress)},resume(){
  if(!awake())return;
  retries=0;lastTime=-1;
  if(video.paused)start();else{showFrame();schedule()}
 }};
 if(onScreen&&!document.hidden)start()
}
function stageAt(n){
 const sky=$('#lastSky');
 if(!less.matches&&$stage.dataset.page!==names[n+1]&&$stage.dataset.page){
  sky.getAnimations().forEach(a=>a.cancel());
  sky.style.background=getComputedStyle($('.sky')).background;
  motion(sky,[{opacity:1},{opacity:0}],645)
 }
 $stage.dataset.page=names[n+1];

 window.shotoShow(n)
}
function setPose(n,origin=null,soft=false){
 poses.forEach((p,i)=>p.classList.toggle('active',i===n+1));
 setOutfit(false);stageAt(n);playTake(n);
 if(!soft&&n===-1)motion(poses[0],[{translate:'6% 1%',opacity:.3},{translate:'0 0',opacity:1}],366)
}
function applyPage(n,focus){
 active=n;
 if(n===-1)showCover(focus);
 else{selected=n;select(n);showDetail(n,focus)}
 stageAt(n);setOutfit(false);
}
function poseRect(n){
 const b=poses[n+1].getBoundingClientRect(),r=$stage.getBoundingClientRect();
 const h=b.height;
 const w=h*.8;
 return {x:b.x-r.x+(b.width-w)/2,y:b.y-r.y+(b.height-h)/2,w,h}
}
const smoother=p=>{p=limit01(p);return p*p*(3-2*p)};
function exitTitle(n){
 const small=$stage.clientWidth/$stage.clientHeight<=.8;
 const dist=small?'0 10%':'-11% 0';
 const item=n<0?cover:(goal<0?read:$('article'));
 const leave=motion(item,[{translate:'0 0',opacity:1},{translate:dist,opacity:0}],218,0,'cubic-bezier(.44,0,.82,.59)');
 if(leave)leave.effect.updateTiming({fill:'forwards'});
 return leave
}
// One visible gesture at a time. Never rewind the outgoing video while it is on screen.
let resizeToken=0,goal=-1;
new ResizeObserver(()=>++resizeToken).observe($stage);
// Row and column 0 are reserved for the cover. Switching chapters never visits it.
const edgeIds=[
 [null,'combIn','dareIn','frontBlade'],
 ['combOut',null,'hairTurn','hairBlade'],
 ['dareOut','turnHair',null,'turnBlade'],
 ['bladeFront','bladeHair','bladeTurn',null]
];
const directClip=(a,b)=>document.getElementById(edgeIds[a+1][b+1]);
let preloadId=0;
function primeLinks(n){
 const id=++preloadId;
 if(less.matches||economical||!onScreen)return;
 const v=loops[n+1];
 const prepare=()=>{
  if(!onScreen||id!==preloadId||active!==n||document.hidden||busy||!intro.hidden||less.matches)return;
  if(buffered(v)){if(!speculative)cue(directClip(n,n<0?selected:-1))}
  else if(!v.paused&&!v.error)setTimeout(prepare,650)
 };
 setTimeout(prepare,520)
}
for(const [sel,delta] of [['#prevPage',-1],['#nextPage',1],['#back',0]]){
 const prime=()=>{
  if(active<0||less.matches||busy)return;
  cue(directClip(active,delta?(active+3+delta)%3:-1))
 };
 for(const ev of ['focus','pointerenter','pointerdown'])$(sel).addEventListener(ev,prime,{passive:true})
}
function routePath(route,p){
 if(route.size!==resizeToken){
  route.size=resizeToken;
  route.left=poseRect(route.a);route.right=poseRect(route.b)
 }
 const A=route.left,B=route.right;
 const t=smoother(p),x=A.x+(B.x-A.x)*t,y=A.y+(B.y-A.y)*t,w=A.w+(B.w-A.w)*t;
 bridge.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+w/route.layerWidth+')'
}
let crossing=null;
function resetBridge(){
 bridge.style.opacity='0';bridge.hidden=true;
 $stage.classList.remove('passing');
 for(const c of clips){
  c.classList.remove('shown','decoding');
  if(!c.paused)c.pause()
 }
 flight=null;
 poses.forEach((el,i)=>{
  el.classList.toggle('active',i===active+1);
  el.classList.remove('arriving');
  el.style.removeProperty('opacity')
 })
}
// Wait for the actual clip to start. A slow connection must not count as playback.
async function startGesture(route,v,at=0){
 const valid=()=>crossing===route&&!less.matches;
 for(let attempt=0;attempt<2&&valid();attempt++){
  if(attempt){
   if(!preferMP4(v)){
    if(v.error)v.load();
    else if(!v.paused)v.pause()
   }
  }
  if(!isInk(v))window.shotoPrime?.(brush);
  const src=v.src;
  const speed=(route.a===2||route.b===2)?.9:(route.a===0||route.b===0)?.94:1;
  let rejected=false,requested=false,positioned=false,wait=0,mark=performance.now(),received=0,silent=0;
  while(valid()){
   if(document.hidden){await beatFrame();mark=performance.now();requested=false;continue}
   const now=performance.now(),dt=now-mark;mark=now;wait+=dt;silent+=dt;
   const end=v.buffered.length?v.buffered.end(v.buffered.length-1):0;
   if(end>received){received=end;silent=0}
   if(v.error||rejected||silent>4800||wait>13000)break;
   if(!positioned&&v.readyState>=1){
    positioned=true;
    if(!v.seeking&&Math.abs(v.currentTime-at)>.04)v.currentTime=at
   }
   if(!requested){
    requested=true;v.playbackRate=speed;
    runFilm(v).then(ok=>{if(!ok&&v.src===src&&!document.hidden)rejected=true})
   }
   if(!v.paused&&v.readyState>=2&&!v.seeking&&v.currentTime>at+.001&&v.duration>0&&Number.isFinite(v.duration))return true;
   await beatFrame()
  }
 }
 return false
}
async function playRoute(route){
 const {a,b}=route,actor=poses[a+1],dest=poses[b+1],v=directClip(a,b);
 if(!v)return false;
 if(speculative&&speculative.video!==v)speculative.abort.abort();
 const expired=()=>route!==crossing||less.matches;
 const nextLoop=loops[b+1];
 // Keep video elements in the viewport for inline playback on mobile browsers.
 bridge.hidden=false;
 bridge.style.opacity='0';
 bridge.style.transform='translate3d(0,0,0)';
 bridge.style.width='48px';bridge.style.height='60px';
 v.classList.add('decoding');
 cue(v);flight=v;
 if(nextLoop.hasAttribute('src')||buffered(v))cue(nextLoop);
 if(cuts.has(v))await cuts.get(v);
 if(!v.hasAttribute('src'))warm(v);
 if(expired()||!await startGesture(route,v)||expired())return false;
 // The active transition owns the connection until it has a playable frame.
 picture(b);
 if(buffered(v)||!economical)cue(nextLoop);
 const drawNative=isInk(v);
 const stats=v.getVideoPlaybackQuality?.();
 let checked=false;
 let prevFrame=-1,dirty=true;
 if(!drawNative&&v.requestVideoFrameCallback){
  const mark=()=>{
   if(expired())return;
   dirty=true;route.frame=v.requestVideoFrameCallback(mark)
  };
  route.frame=v.requestVideoFrameCallback(mark)
 }
 function paint(){
  if(drawNative)return true;
  const f=Math.floor(v.currentTime*48);
  if(v.readyState<2||v.seeking)return prevFrame!==-1;
  if(prevFrame===f||(!dirty&&route.frame&&f-prevFrame<3))return true;
  if(!window.shotoKey(v,brush))return false;
  dirty=false;prevFrame=f;
  return true
 }
 if(!paint()){
  let ok=false;
  for(let j=0;j<8&&!expired();j++){await beatFrame();prevFrame=-1;dirty=true;if(paint()){ok=true;break}}
  if(!ok||expired())return false
 }
 route.launch();
 $stage.classList.remove('buffering');
 // Commit clip, mask, picture aspect and camera transform together before the next paint.
 bridge.hidden=false;
 bridge.classList.toggle('native',drawNative);
 bridge.classList.toggle('direct',a>=0&&b>=0);
 bridge.classList.toggle('blade-motion',a===2||b===2);
 route.layerWidth=v.videoWidth||512;
 bridge.style.width=route.layerWidth+'px';
 bridge.style.height=(route.layerWidth*1.25)+'px';
 for(const c of clips)c.classList.toggle('shown',c===v&&drawNative);
 brush.hidden=drawNative;

 $stage.classList.add('passing');
 routePath(route,0);
 bridge.style.opacity='0';
 if(!isInk(nextLoop)){
  const init=()=>{if(!expired())window.shotoPrime?.(dest.querySelector('canvas'))};
  if(window.requestIdleCallback)requestIdleCallback(init,{timeout:720});
  else setTimeout(init,610)
 }
 let primed=false;
 let detached=false,started=false,clock=performance.now(),lastTime=-1,resumeAt=0,missedPaint=0;
 let wasHidden=false;
 do{
  if(expired())return false;
  if(document.hidden){wasHidden=true;await beatFrame();continue}
  const time=v.currentTime,now=performance.now();
  if(wasHidden||time!==lastTime||route.resumed){
   clock=now;lastTime=time;wasHidden=route.resumed=false;
   if($stage.classList.contains('buffering'))$stage.classList.remove('buffering')
  }
  if(v.error||now-clock>6500)return false;
  if(!v.ended&&now>resumeAt&&(v.paused||now-clock>1200)){
   resumeAt=now+950;runFilm(v)
  }
  if(now-clock>360)$stage.classList.add('buffering');
  if(!paint()){
   if(++missedPaint>12)return false;
   await beatFrame();continue
  }
  missedPaint=0;
  const progress=limit01(time/Math.max(.05,v.duration-1/48));
  if(!checked&&stats&&progress>.28){
   checked=true;
   const now=v.getVideoPlaybackQuality();
   const missed=now.droppedVideoFrames-stats.droppedVideoFrames;
   // If this device is behind, spend less on paper texture, not on Shoto or the fish.
   if(missed>=4 && missed>(now.totalVideoFrames-stats.totalVideoFrames)*.22)$stage.classList.add('lighter')
  }
  if(!detached){
   const alpha=smoother(progress/.085);
   bridge.style.opacity=String(alpha);
   actor.style.opacity=String(1-alpha*alpha);
   if(alpha>=.999){
    detached=true;actor.style.opacity='0';bridge.style.opacity='1';stopTake()
   }
  }
  routePath(route,progress);
  if(!primed&&(progress>.52||buffered(v))){
   primed=true;
   cue(nextLoop)
  }
  if(progress>=.908&&!started){
   started=true;
   dest.style.opacity='0';dest.classList.add('active','arriving');
   dest.classList.remove('moving');

   playTake(b);
   route.running=true
  }
  if(started&&dest.classList.contains('moving')){
   const f=smoother((progress-.94)/.06);
   dest.style.opacity=String(f);bridge.style.opacity=String(1-f*f)
  }
  if(v.ended||progress>=1)break;
  await beatFrame()
 }while(true);
 // Keep the last drawn frame while the resting portrait seeks and decodes.
 const until=performance.now()+760;
 const still=dest.querySelector('.base');
 while(!expired()&&!document.hidden&&!dest.classList.contains('moving')){
  const now=performance.now();
  if(now>=until&&(still.naturalWidth||now>=until+1600))break;
  await beatFrame()
 }
 if(!expired()&&dest.classList.contains('moving')&&Number(dest.style.opacity)<.98){
  const from=Number(dest.style.opacity),now=performance.now();
  let mix=from;
  while(mix<1&&!expired()&&!document.hidden){
   await beatFrame();mix=from+(1-from)*smoother((performance.now()-now)/96);
   dest.style.opacity=String(mix);bridge.style.opacity=String(1-mix*mix)
  }
 }
 return true
}
function navigate(delta){
 const origin=queued??(busy?goal:active);
 if(origin>=0)switchTo((origin+delta+3)%3)
}
async function switchTo(n,focus=true){
 if(!intro.hidden)return;
 if(busy){queued=n;return}
 if(n===active)return;
 if(less.matches)picture(n);
 busy=true;goal=n;syncReplay();openMixer(false);
 if(travel)land();
 if($stage.classList.contains('study'))setOutfit(false);
 const a=active;
 const route=crossing={a,b:n,size:-1,running:false};
 let applied=false,timer,leave;
 const commit=()=>{
  if(applied||route!==crossing)return;
  applied=true;
  clearTimeout(timer);leave?.cancel();++resizeToken;
  applyPage(n,focus);$('#river').classList.remove('leaving')
 };
 $stage.setAttribute('aria-busy','true');
 try{
  if(!less.matches){
   route.launch=()=>{
    if(crossing!==route||route.launched)return;
    route.launched=true;
    if(a<1)$('#river').classList.add('leaving');
    leave=route.leave=exitTitle(a);
    timer=route.timer=setTimeout(commit,190)
   };
   const waitHint=setTimeout(()=>{if(crossing===route&&!route.launched)$stage.classList.add('buffering')},220);
   try{
    const done=await playRoute(route);
    if(!done&&crossing===route&&!less.matches)console.warn('Переключение Шото без видео',edgeIds[a+1][n+1]);
   }finally{clearTimeout(waitHint);if(crossing===route)$stage.classList.remove('buffering')}
  }
 }finally{
  if(crossing!==route)return;
  if(route.frame)directClip(a,n).cancelVideoFrameCallback(route.frame);
  commit();crossing=null;
  if(!route.running){
   picture(n);
   const el=poses[n+1];
   el.classList.remove('moving');
   el.classList.add('active');
   playTake(n);
   motion(el,[{opacity:.42},{opacity:1}],170)
  }
  resetBridge();
  const used=directClip(a,n);
  if(used&&!economical)setTimeout(()=>{
   if(!busy&&intro.hidden&&used.paused&&used.currentTime>.05)cue(used)
  },170);
  $stage.removeAttribute('aria-busy');busy=false;
  if(queued!==null){const next=queued;queued=null;switchTo(next)}
  if(!busy)primeLinks(n);
  syncReplay()
 }
}
function wakePortrait(){
 if(!document.hidden&&onScreen&&intro.hidden&&currentMovie?.paused)idle?.resume()
}
$stage.addEventListener('pointerdown',wakePortrait,{passive:true});
$stage.addEventListener('keydown',wakePortrait);
function restoreMovies(){
 if(document.hidden||!onScreen||!intro.hidden||less.matches)return;
 idle?.resume();
 if(crossing){
  crossing.resumed=true;
  if(flight&&flight.paused&&!flight.ended)runFilm(flight)
 }else if(!busy)primeLinks(active)
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){restoreMovies();return}
 idle?.cancel();
 currentMovie?.pause();flight?.pause()
});
window.addEventListener('pageshow',restoreMovies);
if(mobile)new IntersectionObserver(entries=>{
 const visible=entries[entries.length-1].isIntersecting;
 if(visible===onScreen)return;
 onScreen=visible;
 if(visible)restoreMovies();
 else if(intro.hidden&&!busy){idle?.cancel();currentMovie?.pause()}
}).observe($stage);
less.addEventListener('change',()=>{if(intro.hidden&&!busy)playTake(active)});
$('#prevPage').onclick=()=>navigate(-1);
$('#nextPage').onclick=()=>navigate(1);
back.onclick=()=>switchTo(-1);
const player=$('.player'),platter=$('.platter'),disc=$('.disc'),play=$('.toggle'),speaker=$('.speaker');
let firstLoad=true,shift=null;
function colorTurn(index){
 const next=index===1?'B':'A';
 if($stage.dataset.side===next)return;
 const swap=()=>{$stage.dataset.side=next;window.shotoRefresh?.()};
 if(less.matches||firstLoad){swap();firstLoad=false;return}
 const box=disc.getBoundingClientRect();
 const x=box.x+box.width/2,y=box.y+box.height/2;
 const r=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
 const pulse=$('#themeRing i');pulse.style.left=x+'px';pulse.style.top=y+'px';
 function spread(){
  pulse.getAnimations().forEach(a=>a.cancel());
  motion(pulse,[{opacity:.87,scale:.11},{opacity:.68,offset:.57},{opacity:0,scale:4.45}],755,0,'cubic-bezier(.28,.59,.31,1)')
 }
 if(mobile||!document.startViewTransition||busy||navigator.hardwareConcurrency<=4){swap();spread();return}
 shift?.skipTransition();
 const job=shift=document.startViewTransition(swap);
 job.ready.then(()=>{
   if(job!==shift)return;
   document.documentElement.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+r+'px at '+x+'px '+y+'px)']},{duration:645,easing:'cubic-bezier(.32,.68,.25,1)',pseudoElement:'::view-transition-new(root)'});
 }).catch(()=>{});job.finished.finally(()=>{if(shift===job)shift=null})
}

let now=0,audioUIReady=false;
const deck=new SpinDeck({disc,tracks,
 onRotate:a=>{if((active<1||busy)&&(!$stage.classList.contains('dancing')||$stage.classList.contains('revealing')))platter.style.transform='rotate('+a+'deg)'},
 onChange:({index,loading,playing,scratching,error})=>{
 const {side,name}=tracks[index];
 colorTurn(index);
 if(index!==now)motion($('.label'),[{scale:'.35',rotate:'-57deg',opacity:0},{scale:'1',rotate:'0deg',opacity:1}],510);
 now=index;
 player.classList.toggle('held',scratching);$stage.classList.toggle('scrub',scratching);
 player.classList.toggle('is-playing',playing);
 player.classList.toggle('side-b',index===1);
 
 if(audioUIReady)syncMixer();
 play.setAttribute('aria-label',play.title=playing?'Пауза':'Воспроизвести');
 play.querySelector('use').setAttribute('href',playing?'#pause':'#play');
 $('.sideName').textContent=side;$('.miniDisc').title='Сторона '+side+' · '+name+'. Сменить пластинку и оформление';
 $('#discText').textContent='SHOTO • SIDE '+side;
 $('#side').textContent=error?'Ошибка':loading?'Загрузка':scratching?'Скретч':'Сторона '+side;
 $('#song').textContent=name;$('#song').title=tracks[index].artist+' — '+name+' · '+tracks[index].bpm+' BPM';
 }});

$('#prevTrack').onclick=()=>deck.change(-1);
$('#nextTrack').onclick=$('.miniDisc').onclick=()=>deck.change(1);
document.addEventListener('keydown',ev=>{
 if(ev.altKey||ev.metaKey||ev.ctrlKey)return;
 const k=ev.key;
 if(!intro.hidden){
   if(k==='Escape'){ev.preventDefault();endIntro(true)}
   else if(['Enter',' '].includes(k)&&!ev.target.closest('button')){ev.preventDefault();if(intro.classList.contains('ready'))dance(true);else endIntro(true)}
   return
 }
 if(k==='Escape'&&$stage.classList.contains('study')){$('#fit').click();return}
 if(k==='Escape'&&(active>=0||busy)){switchTo(-1);return}
 if(ev.target===disc&&['ArrowLeft','ArrowRight'].includes(k)){
   ev.preventDefault();deck.scratch(k==='ArrowLeft'?-.175:.175);return
 }
 if(active>=0){
   if(['ArrowLeft','ArrowRight'].includes(k)){ev.preventDefault();navigate(k==='ArrowLeft'?-1:1)}
   return
 }
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(k)){
   ev.preventDefault();select(k==='End'?2:k==='Home'?0:selected+(['ArrowUp','ArrowLeft'].includes(k)?-1:1),true)
 }else if(k==='Enter'&&!ev.target.closest('button'))switchTo(selected);
});
// The record that crosses the frame on contact locks to the real deck's angle.
const query = new URLSearchParams(location.search);
const comparing=query.has('compare');
let scheme=['left','right','arc'].includes(query.get('deck'))?query.get('deck'):'arc';
const panel=$('#chooser');
if(comparing){document.documentElement.classList.add('try');panel.hidden=false}
function layout(k,initial=false){
 scheme=k;
 $stage.dataset.deck=k==='left'?'left':'right';
 all('#chooser [data-set]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.set===scheme)));
 window.shotoLayout(k==='left',initial);
}
layout(scheme,true);
const halo=$('#rushRing'),ghost=document.createElement('div');
ghost.className='travel';
const ghostLabel=$('.label').cloneNode(true);
ghostLabel.querySelectorAll('[id]').forEach(n=>{n.id+='Travel'});
ghostLabel.querySelectorAll('textPath').forEach(n=>n.setAttribute('href',n.getAttribute('href')+'Travel'));
ghost.append($('.platter').cloneNode(false),$('.shine').cloneNode(false),$('.pin').cloneNode(false));
ghost.firstElementChild.append(ghostLabel);
halo.append(ghost);
let travel=0;
function land(){
 cancelAnimationFrame(travel);travel=0;
 halo.classList.remove('flying');
 $stage.classList.remove('catching')
}
function recordIn(){
 if(scheme!=='arc'||less.matches)return;
 land();halo.classList.add('flying');$stage.classList.add('catching');
 ghost.style.setProperty('--label',getComputedStyle(player).getPropertyValue('--label'));
 ghost.querySelector('#discTextTravel').textContent=$('#discText').textContent;
 let origin=performance.now(),w=$stage.clientWidth,h=$stage.clientHeight,phone=w/h<=.8;
 const end=disc.getBoundingClientRect(),r=end.width/2,X=end.x+r,Y=end.y+r;
 const ease=x=>x*x*(3-2*x);
 const A=phone?w*.077:w*.181,B=h*.52,L=w*.113,U=h*.151,half=Math.min(w,h)*.39;
 const seg=(a,b,c,f)=>a*(1-f)*(1-f)+2*b*f*(1-f)+c*f*f;
 const lerp=(a,b,p)=>a*(1-p)+b*p;
 const key=(now)=>{
   let s=Math.min(1,(now-origin)/1010);
   if(s>=1){land();return}
   const u=Math.min(speedup(s),1),v=ease(Math.max(0,(s-.35)/.65));
   let x=lerp(A,L,u),y=lerp(B,U,u),size=lerp(0,half,u);
   if(v>0){
    x=seg(L,w*.572,X,v);y=seg(U,-h*.058,Y,v);
    size=seg(half,Math.max(h,w)*.53,r,v)
   }
   ghost.style.transform='translate3d('+(x-size)+'px,'+(y-size)+'px,0) scale('+(size/330)+')';
   ghost.firstElementChild.style.transform='rotate('+(deck.angle-339*Math.pow(1-s,1.5))+'deg)';
   ghost.style.opacity=String(Math.min(1,Math.max(0,(1-s)*18)));
   if(s>.944)$stage.classList.remove('catching');
   travel=requestAnimationFrame(key)
 };
 function speedup(s){return 1-Math.pow(1-Math.min(1,s/.35),2.6)}
 travel=requestAnimationFrame(key)
}
all('#chooser button').forEach(btn=>btn.addEventListener('click',async()=>{
 if(busy)return;
 const next=btn.dataset.set;
 if(!intro.hidden)endIntro(true);
 land();
 if(next)layout(next);
 if(active!==-1)await switchTo(-1,false);
 if(next==='arc'||!next)begin(true)
}));

const movie=$('#intro video'), gate=$('.gateway'), wall=$('.danceWall');
// No film request at the gate. This also makes skipping instant on cellular.
function loadDance(){
 if(movie.hasAttribute('src'))return;
 movie.preload='auto';
 movie.src=mobile?movie.dataset.phone:movie.dataset.file
}
const lock=(yes)=>[$('header'),player,cover,read].forEach(n=>n.inert=yes);
let ticket=0,frame,manual=false,mix=false,baseSpeed=1,hasAudio=false,launched=false;
const sec=5.76;
const clamp01=x=>Math.max(0,Math.min(1,x));
let introBox=null;
function positionMovie(ratio){
 if(!introBox||introBox.token!==resizeToken){
  introBox={w:$stage.clientWidth,h:$stage.clientHeight,box:poses[0].getBoundingClientRect(),token:resizeToken}
 }
 const {w,h,box}=introBox;
 const endH=box.height/1.189815;
 const endX=box.left+scrollX+box.width/2,endY=box.top+scrollY+endH*(.5-42/864);
 // The opening can be framed tighter until the first floor sweep.
 let wide=clamp01((ratio-.183)/.135);
 wide=wide*wide*(3-2*wide);
 let recover=clamp01((ratio-.552)/.148);
 recover=recover*recover*(3-2*recover);
 const zoom=1.007+clamp01(1.93-1.5*w/h)*(.49*(1-wide)+.35*recover);
 const startH=Math.min(h,w*9/16*zoom);
 let p=clamp01((ratio-.685)/.302);
 p=p*p*(3-2*p);
 const height=startH+(endH-startH)*p;
 const drift=manual?0:Math.pow(clamp01(1-ratio/.125),2);
 const startX=w*(.5+(w/h>1.26?.157*drift:0));
 const startY=h*(.5-(w/h<.58?.048*drift:0))+(Math.min(h,w*9/16*(1.007+.49*clamp01(1.93-1.5*w/h)))-startH)*.43*(1-recover);
 wall.classList.toggle('afloat',p>0&&w/h<1.6);
 const cx=startX+(endX-startX)*p,cy=startY+(endY-startY)*p;
 const scale=height/864;
 wall.style.transform='translate3d('+(cx-height*8/9)+'px,'+(cy-height/2)+'px,0) scale('+scale+')'
}
let startWatch,animating=false, soundTicket=0, cueReady=false, preparingHome=false;
const notice=$('#startError');
function endIntro(focus=false){
 if(intro.hidden)return;
 clearTimeout(startWatch);
 const shown=launched,elapsed=movie.currentTime/baseSpeed;
 ++ticket;cancelAnimationFrame(frame);animating=false;
 if(focus)land();
 movie.pause();movie.muted=true;
 if(movie.hasAttribute('src')&&!buffered(movie)&&!movie.ended){
  movie.removeAttribute('src');movie.preload='none';movie.load()
 }
 if(!deck.stream&&hasAudio&&deck.playing&&deck.loading){
  if(cueReady)deck.releaseCue(elapsed);
  else{
   const token=soundTicket;
   pendingSound.then(ok=>{
    if(ok&&token===soundTicket&&deck.loading&&intro.hidden)deck.releaseCue(elapsed);
   })
  }
 }else if(!deck.stream&&hasAudio&&!mix)deck.pause();
 hasAudio=false;mix=false;launched=false;
 intro.hidden=true;intro.classList.remove('ready','waiting','running');
 intro.style.opacity='';$stage.classList.remove('dancing','revealing');
 lock(false);
 showCover(false);setPose(-1,null,shown);syncReplay();
 if(focus||manual||shown)entries[selected].focus({preventScroll:true});
 motion($('.console'),[{translate:'10% 110%',opacity:0},{translate:'0 0',opacity:1}],466,78)
}
let pendingSound=Promise.resolve(false);
function timeFrame(id){
 if(id!==ticket||intro.hidden)return;
 const t=movie.currentTime,ratio=t/sec;
 if(document.hidden){frame=requestAnimationFrame(()=>timeFrame(id));return}
 if(!animating&&!movie.paused&&movie.readyState>=2){
  clearTimeout(startWatch);mix=animating=true;
  intro.classList.add('running');intro.classList.remove('waiting')
 }
 // Side A carries its own exact 5.76-second music cue. No full-track wait on start.
 if(!deck.stream&&hasAudio&&deck.index!==0&&cueReady&&deck.loading&&animating)deck.releaseCue(t/baseSpeed);
 if(deck.stream&&hasAudio&&cueReady&&animating&&deck.playing&&!deck.loading&&!deck.stream.seeking&&t<sec-.35){
  const expected=tracks[deck.index].cue+t/baseSpeed;
  if(Math.abs(deck.position-expected)>.22)deck.stream.currentTime=expected;
  cueReady=false
 }
 if(ratio>.52&&!preparingHome){
  preparingHome=true;
  if(!less.matches)cue(loops[0])
 }
 positionMovie(ratio);
 if(ratio>=.912&&!launched){
  launched=true;$stage.classList.add('revealing');
  if(scheme==='arc')recordIn()
 }
 if(ratio>.968)intro.style.opacity=String(1-clamp01((ratio-.968)/.032));
 if(movie.ended||t>=sec-.002){endIntro();return}
 frame=requestAnimationFrame(()=>timeFrame(id))
}
function retryIntro(id){
 if(id!==ticket||intro.hidden)return;
 clearTimeout(startWatch);if(hasAudio)deck.pause();
 ++ticket;cancelAnimationFrame(frame);animating=mix=launched=hasAudio=false;
 movie.pause();movie.muted=true;
 intro.classList.remove('running','waiting');intro.classList.add('ready');
 intro.style.opacity='';$stage.classList.remove('revealing');
 gate.inert=false;
 notice.textContent='Видео не загрузилось. Нажми ещё раз или выбери «В меню».';
 if(movie.error||movie.readyState<2)movie.load()
}
async function dance(sound){
 if(intro.classList.contains('waiting')||intro.classList.contains('running')||intro.hidden)return;
 const id=++ticket,token=++soundTicket;
 clearTimeout(startWatch);
 startWatch=setTimeout(()=>{
   if(ticket===id&&!animating&&!intro.hidden&&!document.hidden)retryIntro(id)
 },9500);
 hasAudio=sound;mix=animating=launched=cueReady=preparingHome=false;
 notice.textContent='';
 intro.classList.remove('ready');intro.classList.add('waiting');
 gate.inert=true;
 loadDance();
 if(movie.error||movie.networkState===3)movie.load();
 if(movie.ended||movie.currentTime>.002)movie.currentTime=0;
 movie.muted=mobile||!sound||deck.index!==0||deck.level===0;
 movie.playbackRate=baseSpeed=tracks[deck.index].introSpeed;
 if(!sound)deck.pause();
 pendingSound=sound?deck.prime():Promise.resolve(false);
 if(sound&&deck.ctx&&movie.volume!==deck.level&&!deck.introGain){
  try{
   const output=deck.ctx.createGain();output.gain.value=deck.level;
   const input=deck.ctx.createMediaElementSource(movie);
   input.connect(output).connect(deck.ctx.destination);
   deck.introGain=output
  }catch{}
 }
 pendingSound.then(ok=>{if(token===soundTicket)cueReady=!!ok});
 // Mobile audio was unlocked by the tap. Let its first samples arrive before
 // moving the muted picture, with a bounded wait if audio is unavailable.
 if(deck.stream&&sound){
  let timeout;
  await Promise.race([pendingSound,new Promise(resolve=>{timeout=setTimeout(resolve,2400)})]);
  clearTimeout(timeout);
  if(id!==ticket||document.hidden||intro.hidden)return
 }
 const playNow=movie.play();
 try{
  await playNow;
 }catch(e){
  if(ticket!==id||document.hidden)return;
  if(!movie.muted&&e.name==='NotAllowedError'){
   movie.muted=true;deck.pause();hasAudio=false;
   try{await movie.play()}catch(_){retryIntro(id);return}
  }else{retryIntro(id);return}
 }
 if(ticket===id)timeFrame(id)
}
function begin(replay=false){
 if(replay){
  if(!intro.hidden||active!==-1||busy)return;
  openMixer(false);shift?.skipTransition();
  const route=crossing;
  crossing=null;queued=null;busy=false;++preloadId;
  if(route){
   clearTimeout(route.timer);route.leave?.cancel();
   if(route.frame)directClip(route.a,route.b).cancelVideoFrameCallback(route.frame);
  }
  $stage.removeAttribute('aria-busy');$stage.classList.remove('buffering');
  $('#river').classList.remove('leaving');
  active=goal=-1;
  resetBridge();
  setOutfit(false);
  cover.hidden=false;read.hidden=back.hidden=true;
  $stage.classList.remove('read','look');
  stageAt(-1);
  introBox=null
 }
 land();stopTake();++ticket;++soundTicket;
 poses[0].classList.remove('moving','complete');
 manual=replay;active=-1;animating=false;
 wall.classList.remove('afloat');intro.hidden=false;lock(true);syncReplay();
 if(!replay&&comparing&&!query.has('deck')){endIntro();return}
 intro.classList.remove('waiting','running');
 gate.inert=false;movie.muted=true;
 intro.style.opacity='';intro.classList.add('ready');$stage.classList.add('dancing');
 positionMovie(0);
 if(replay){$('#skip').focus({preventScroll:true});dance(deck.playing&&!explicitMute&&deck.level>0)}
}
movie.addEventListener('ended',()=>{if(movie.ended&&animating&&!intro.hidden)endIntro()});
movie.addEventListener('error',()=>{if(movie.error&&!intro.hidden&&!intro.classList.contains('ready'))retryIntro(ticket)});

let explicitMute=false;
const mixer=$('.mixer'),box=$('#volumeBox'),level=$('#volumeLevel'),mute=$('.muteLevel');
let lastLevel=100,closeTimer,lastTouch=0;
function openMixer(open=true){
 clearTimeout(closeTimer);
 box.hidden=!open;
 speaker.setAttribute('aria-expanded',String(open))
}
function syncMixer(){
 const value=Number(level.value);
 const audible=deck.playing&&value>0;
 speaker.setAttribute('aria-pressed',String(audible));
 speaker.setAttribute('aria-label',matchMedia('(hover:none)').matches?'Настроить громкость':audible?'Громкость. Выключить звук':'Громкость. Включить звук');
 mute.setAttribute('aria-pressed',String(audible));
 mute.setAttribute('aria-label',audible?'Выключить звук':'Включить звук');
 $('#volumeValue').textContent=value+'%';
 level.setAttribute('aria-valuetext',value+'%');
 level.style.setProperty('--level',value+'%')
}
function setLevel(value){
 level.value=value;
 if(value>0)lastLevel=value;
 const gain=value/100;
 deck.setLevel(gain);
 movie.volume=gain;
 if(deck.introGain)deck.introGain.gain.value=gain;
 try {localStorage.setItem('shoto.volume.v1',String(value))}catch{}
 syncMixer()
}
let savedVolume;
try{savedVolume=localStorage.getItem('shoto.volume.v1')}catch{}
setLevel(savedVolume!=null&&Number.isFinite(+savedVolume)?Math.max(0,Math.min(+savedVolume,100)):100);
function toggleSound(){
 if(!+level.value){setLevel(lastLevel);if(!deck.playing)deck.toggle()}
 else deck.toggle();
 explicitMute=!deck.playing;
 syncMixer()
}
level.addEventListener('input',()=>{
 setLevel(+level.value);
 if(+level.value&&!deck.playing)deck.toggle();
 explicitMute=!+level.value;
});
mute.onclick=toggleSound;
mixer.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')openMixer()});
mixer.addEventListener('pointerleave',e=>{
 if(e.pointerType==='mouse'&&!level.matches(':active'))closeTimer=setTimeout(()=>openMixer(false),240)
});
level.addEventListener('change',()=>{if(!mixer.matches(':hover')&&matchMedia('(hover:hover)').matches)closeTimer=setTimeout(()=>openMixer(false),500)});
speaker.addEventListener('pointerdown',e=>{lastTouch=e.pointerType!=='mouse'?performance.now():0});
speaker.onclick=e=>{
 if(e.pointerType==='touch'||e.pointerType==='pen'||(lastTouch>0&&performance.now()-lastTouch<850)){
  openMixer(box.hidden);return
 }
 if(e.detail===0&&box.hidden){openMixer();level.focus();return}
 toggleSound()
};
speaker.addEventListener('keydown',e=>{
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();openMixer();level.focus({preventScroll:true})
 }
});
document.addEventListener('pointerdown',e=>{if(!mixer.contains(e.target))openMixer(false)},true);
mixer.addEventListener('focusout',e=>{if(!mixer.contains(e.relatedTarget)&&!mixer.matches(':hover'))openMixer(false)});
mixer.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();speaker.focus({preventScroll:true});openMixer(false)}
 if(e.key==='Escape'||e.key.startsWith('Arrow')||e.key==='Home'||e.key==='End'||e.key===' '||e.key==='Enter')e.stopPropagation()
});

audioUIReady=true;
disc.onclick=play.onclick=toggleSound;

$('#start').onclick=()=>{explicitMute=false;if(!+level.value)setLevel(lastLevel);dance(true)};
$('#quiet').onclick=()=>{explicitMute=true;dance(false)};

new ResizeObserver(()=>{if(!intro.hidden){introBox=null;positionMovie(movie.currentTime/sec)}}).observe($stage);
document.addEventListener('visibilitychange',()=>{
 if(intro.hidden||intro.classList.contains('ready'))return;
 if(document.hidden)movie.pause();
 else{
  const id=ticket;
  movie.play().then(()=>{if(id===ticket&&!animating){cancelAnimationFrame(frame);timeFrame(id)}}).catch(()=>{if(!document.hidden)retryIntro(id)})
 }
});

let outfitTicket=0;
function setOutfit(full){
 ++outfitTicket;
 const fit=$('#fit'), model=$('#wardrobe');
 $stage.classList.toggle('study',full);
 model.hidden=!full;
 fit.hidden=active!==0;
 fit.setAttribute('aria-pressed',String(full));
 fit.title=full?'Вернуться к портрету':'Посмотреть Шото в полный рост';
 fit.querySelector('span').textContent=full?'К портрету':'В полный рост';

 if(full)motion(model,[{translate:'0 7%',scale:'.86',opacity:0},{translate:'0 0',scale:'1',opacity:1}],315)
}
for(const ev of ['pointerenter','focus','pointerdown'])$('#fit').addEventListener(ev,()=>showImage($('#wardrobe')));
$('#fit').onclick=async()=>{
 if(busy||active!==0)return;
 const fit=$('#fit'),model=$('#wardrobe');
 if(!model.hidden){setOutfit(false);return}
 const id=++outfitTicket;
 fit.setAttribute('aria-busy','true');
 showImage(model);
 try{
  await model.decode();
  if(id===outfitTicket&&!busy&&active===0)setOutfit(true)
 }catch{
  if(id===outfitTicket){
   model.dataset.src=model.getAttribute('src');
   model.removeAttribute('src');
   fit.querySelector('span').textContent='Загрузить ещё раз'
  }
 }finally{fit.removeAttribute('aria-busy')}
};
restart.onclick=()=>{if(!restart.hidden&&!busy&&active===-1)begin(true)};
$('#skip').onclick=()=>endIntro(true);
intro.addEventListener('click',e=>{if(intro.classList.contains('ready')&&!e.target.closest('button'))dance(true)});
for(const button of all('#intro button'))button.disabled=false;
begin();
})();
