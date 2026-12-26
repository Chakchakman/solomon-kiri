/* The print, wake and LP share one clock, including while reading. */
(()=>{
'use strict';
const $=q=>document.querySelector(q), root=$('#stage'),systemMotion=matchMedia('(prefers-reduced-motion:reduce)');
const optIn=$('#enableMotion');
const quiet=window.shotoMotion=new EventTarget();
function updateMotion(reduce){
 quiet.matches=reduce;
 optIn.hidden=!reduce;
 quiet.dispatchEvent(new Event('change'))
}
updateMotion(systemMotion.matches);
optIn.addEventListener('click',()=>updateMotion(false));
systemMotion.addEventListener('change',()=>updateMotion(systemMotion.matches));
const mobile=window.shotoMobile;
const below=$('#current'),above=$('#sparks'), g=below.getContext('2d'),fx=above.getContext('2d');
let W=1,H=1,u=1,small=false, mode=-1, entered=0, t=0,last=0,rx=0,ry=0,tx=0,ty=0;
const tau=2*Math.PI, {cos,sin,pow}=Math, lerp=(x,y,k)=>x+(y-x)*k,clamp=x=>Math.max(0,Math.min(1,x)),cubic=x=>x*x*(3-2*x);
let cream='#fff0cc',ink='#141216',dark=false;
let seed=3322;
function rand(){seed=16807*seed%2147483647;return seed/2147483647}
const dust=Array.from({length:185},()=>[rand(),rand(),rand(),rand()]);
function resize(){
 deckDirty=true;W=root.clientWidth;H=root.clientHeight;
 small=W/H<=.8;u=Math.min(W/1200,H/750);
 const s=Math.min(devicePixelRatio||1,mobile?1:1.35,1280/W,1100/H);
 for(const canvas of [below,above]){
  canvas.width=Math.ceil(W*s);canvas.height=Math.ceil(H*s);
  canvas.getContext('2d').setTransform(s,0,0,s,0,0)
 }
 render()
}
function arc(c,x,y,r,a,b,w,col){
 c.beginPath();c.arc(x,y,r,a,b);
 c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function dot(c,x,y,r,col){
 c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()
}
function streak(c,x,y,len,w,dy,col){
 c.fillStyle=col;c.beginPath();c.moveTo(x,y);
 c.lineTo(x+len*.73,y+dy*.73-w);c.lineTo(x+len,y+dy);c.lineTo(x+len*.54,y+dy*.54+w*.55);c.closePath();c.fill()
}
function shine(c,x,y,r,color){
 c.fillStyle=color;c.beginPath();
 for(let i=0;i<8;i++){let a=i*tau/8+.15,d=i%2?.12:1;c.lineTo(x+cos(a)*d*r,y+sin(a)*d*r*1.3)}
 c.fill()
}
const theme=[
 // focus point and radius as fractions of the frame, orbital speed, angle
 [.877,.46,.491,0],[.914,.47,.537,1],[.718,.34,.498,1.9],[.772,.487,.471,2.9]];
const phone=[[.91,.296,.536,0],[.975,.244,.52,1],[.44,.202,.52,1.9],[.52,.218,.435,2.9]];
let corner=false,from=theme[0],target=0,place=from;
const ticks=[new Path2D(),new Path2D()];
for(let i=0;i<75;i++){
 const a=i*tau/75, r=1.087*292, p=ticks[i%5===0?0:1];
 p.moveTo(r*cos(a),r*sin(a));p.arc(0,0,r,a,a+.004)
}
function record(x,y,R,spin){
 g.save();g.translate(x,y);g.rotate(.18*t+spin);
 const sk=R/292;
 if(mode===1)dot(g,0,0,R,(dark?'#09aec6':'#ff8126'));
 arc(g,0,0,1.014*R,-.21,3.88,sk*4.2,cream);
 arc(g,0,0,1.063*R,1.39,4.6,sk*1.8,cream);
 arc(g,0,0,1.058*R,3.06,4.02,sk*5,(dark?'#62edff':'#ffdc87'));
 arc(g,0,0,1.11*R,-.66,1.01,sk*1.2,(dark?'#06516a':'#591909'));
 arc(g,0,0,1.031*R,.85,1.63,sk*6,cream);
 g.save();g.scale(sk,sk);
 g.lineWidth=16;g.strokeStyle=dark?'#06102d':'#4e1d17';g.stroke(ticks[0]);
 g.lineWidth=5;g.strokeStyle=dark?'#77f9fe':'#ffda94';g.stroke(ticks[1]);
 g.restore();
 for(let i=0;i<3;i++){
   let a=-t*.58+2.09*i;
   dot(g,Math.cos(a)*R*1.045,Math.sin(a)*R*1.045,sk*4,cream);
   arc(g,0,0,R*1.045,a,a+.62,1.6*sk,cream)
 }
 g.restore()
}
function burst(x,y,r,elapsed){
 const e=clamp(elapsed/.6),ang=.3+sin(t*.4)*.08;
 for(let j=0;j<(mobile?36:68);j++){
   const [a,b,c,d]=dust[j];
   let phi=6.283*a+ang,rad=r*(.5+b*.77+((t*.33+c)%1)*.51)*(.81+.19*e);
   let len=r*(.35+d*.97);
   streak(g,x+cos(phi)*rad,y+sin(phi)*rad,len*cos(phi),u*(j%4===0?34:8)*(1-e*.55),len*sin(phi),j%4===0?(dark?'#174373':'#7a1812'):j%3?(dark?'#4aeeef':'#ffcf75'):(dark?'#b8fcff':'#fff2ce'));
 }
}
function weather(dt){
 const unit=small?Math.min(W/435,H/820):u;
 fx.save();
 for(let i=0;i<dust.length;i++){
   let [a,b,c,d]=dust[i],x,y;
   if(mode===2){
     if(i>=31)break;
     const life=(b+t*(.1+.18*c))%1;
     x=(small?.02+.94*a:.46+.54*a)*W+10*Math.sin(5*a+life*9)*unit;
     y=(small?.426:.99)*H-life*H*(small?.446:1.07);
     const cxt=small?(x>W*.24&&x<W*.81?g:fx):(x>W*.65&&x<W*.89?g:fx);
     cxt.save();
     cxt.globalAlpha=Math.sin(Math.PI*life)*(.76+.2*Math.sin(t*5+18*a));
     streak(cxt,x,y,(5+14*d)*unit,unit*(1+2.4*c),-(3+8*d)*unit,i%3?cream:dark?'#66feff':'#ff9c30');
     cxt.restore();
   }else if(mode===1){
     if(i>=41)break;
     let k=(a+t*(.4+.5*d))%1;
     x=W*(k*1.5-.27);y=(b*1.5+.03-k*.67)*H;
     if(x>.61*W&&x<.85*W&&y<.5*H)continue;
     fx.globalAlpha=.44+.32*c;
     let len=(.018+.124*c*c)*W;
     streak(fx,x,y,len,(1.3+2.4*d)*unit,-len*.46,i%3?cream:ink)
   }else{
     if(i>=18)break;
     let k=(b+t*(.04+.064*d))%1;
     x=W*a+unit*12*Math.sin(7*b+6*k);y=H*(1.06-1.15*k);
     const face=small?(y<H*.34&&x>.27*W&&x<W*.84):x>.61*W&&x<.88*W&&y<.56*H;
     let cxt=face||i%3||y<H*.42&&x<W*.52?g:fx;
     cxt.globalAlpha=.38+.4*sin(k*Math.PI);
     if(i%9===0)shine(cxt,x,y,unit*(3+7*c)*(1+.26*sin(t*3+i)),cream);
     else if(i%4===0)arc(cxt,x,y,unit*(3+6*c),0,tau,1.5*unit,cream);
     else dot(cxt,x,y,unit*(1+3*d),i%7?cream:ink);
     cxt.globalAlpha=1
   }
 }
 fx.restore()
}
const occluded=()=>root.classList.contains('dancing')&&!root.classList.contains('revealing');
const shoal=[$('#goldfish'),$('#catfish')];
// Buffer behind the intro without starting a play/pause race in a lazy iframe.
let swimming=null,fishRetry=0,attempt=0;
function prepareFish(v){
 if(!v.dataset.file||quiet.matches||document.hidden||!visible)return;
 v.muted=true;v.preload='auto';v.src=v.dataset.file;
 delete v.dataset.file
}
// Let the selected portrait start first. No background movie competes with
// the gateway, and the opposite side is only loaded on explicit intent.
let readyForFish=false;
window.shotoRiver=()=>{
 readyForFish=true;
 fish()
};
function retryFish(v){
 if(v!==swimming||!v.paused||fishRetry||attempt>=3)return;
 fishRetry=setTimeout(()=>{fishRetry=0;fish()},[60,200,650][attempt++])
}
function fish(){
 const active=shoal[Number(root.dataset.side==='B')];
 const show=visible&&!document.hidden&&!quiet.matches&&mode<1&&!root.classList.contains('study');
 if(active.dataset.poster&&!occluded()){
  active.poster=active.dataset.poster;delete active.dataset.poster
 }
 const next=show&&readyForFish&&!occluded()?active:null;
 if(next)prepareFish(active);
 if(next!==swimming){
  clearTimeout(fishRetry);fishRetry=attempt=0;
  const old=swimming;swimming=next;
  if(old&&!old.paused)old.pause()
 }
 if(!next||!next.paused||fishRetry)return;
 next.muted=true;
 next.play().catch(()=>retryFish(next))
}
for(const v of shoal){
 v.addEventListener('pause',()=>retryFish(v));
 v.addEventListener('playing',()=>{if(swimming===v)attempt=0});

 v.addEventListener('canplay',()=>{if(swimming===v&&v.paused)fish()})
}
// Unlock muted playback again on a gesture if the browser suspended the frame.
function wakeFish(){
 if(!swimming?.paused)return;
 clearTimeout(fishRetry);fishRetry=attempt=0;fish()
}
root.addEventListener('pointerdown',wakeFish,{passive:true});
root.addEventListener('keydown',wakeFish);
window.addEventListener('pageshow',running);

new MutationObserver(running).observe(root,{attributes:true,attributeFilter:['data-side','class','data-page']});
window.shotoRefresh=()=>render();
function render(){
 const d=t-entered;dark=root.dataset.side==='B';cream=dark?'#c1f8ff':'#fff0cc';ink=dark?'#06132b':'#141216';
 g.clearRect(0,0,W,H);fx.clearRect(0,0,W,H);
 const props=small?phone:theme,q=quiet.matches?1:cubic(clamp(d/.85));
 const targetProps=corner&&target===0?(small?[.097,.175,.385,-1]:[.112,.149,.391,-1]):props[target];
 place=targetProps.map((v,i)=>lerp(from[i],v,q));
 const x=W*place[0]+rx*u*4,y=H*place[1]+ry*u*4,r=place[2]*(small?W:Math.min(H,W*.829));
 const deck=plinth;
 if(deck&&mode<1&&(q<1||deckDirty||Math.abs(rx-prevX)+Math.abs(ry-prevY)>.002)){deckDirty=q<1;prevX=rx;prevY=ry;deck.style.transform='translate3d('+(x-r)+'px,'+(y-r)+'px,0) scale('+(r/330)+')'}
 if(mode!==2){
  record(x,y,r,place[3]);
  if(mode===1)burst(x,y,r,d)
 }else{
  dot(g,x,y,r,dark?'#3bd0cf':'#ff9124');
  record(x,y,r,place[3])
 }
 weather(d)
}
const plinth=$('.plinth');
let raf,visible=true,nextDraw=0,deckDirty=true,prevX=0,prevY=0;
function animate(now){
 raf=0;
 if(!visible||document.hidden||quiet.matches)return;
 const step=mobile?1000/30:t-entered<.85&&W<850?1000/60:1000/30;
 if(now>=nextDraw-1){
   const delta=Math.min(.15,Math.max(0,now-last)/1000);
   last=now;t+=delta;
   nextDraw+=step;
   if(nextDraw<now-1)nextDraw=now+step;
   const k=1-Math.exp(-6*delta);rx=lerp(rx,tx,k);ry=lerp(ry,ty,k);
   render()
 }
 raf=requestAnimationFrame(animate)
}
function running(){
 fish();
 if(!occluded()&&!document.hidden&&visible&&!quiet.matches){
  if(!raf){last=nextDraw=performance.now();raf=requestAnimationFrame(animate)}
 }else{
  if(raf)cancelAnimationFrame(raf);
  raf=0;
  if(quiet.matches)render()
 }
}
window.shotoLayout=(top,initial)=>{
 if(top===corner&&!initial)return;
 deckDirty=true;corner=top;
 from=place;entered=initial?t-1:t;
 render()
};
window.shotoShow=n=>{
 if(mode===n)return;deckDirty=true;from=place;mode=n;target=n+1;entered=t;
 render()
};
root.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){tx=e.clientX/W-.5;ty=e.clientY/H-.5}},{passive:true});
root.addEventListener('pointerleave',()=>{tx=ty=0});
new ResizeObserver(resize).observe(root);
new IntersectionObserver(entries=>{visible=entries[entries.length-1].isIntersecting;running()}).observe(root);
document.addEventListener('visibilitychange',running);quiet.addEventListener('change',running);
resize();running()
})();
