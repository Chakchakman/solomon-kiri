/* One renderer per portrait canvas. The caller schedules decoded frames. */
(() => {
 'use strict';
 const renderers=new WeakMap();
 // The compressed key can be bluer on one edge than the other. Estimate opacity
 // from excess blue, protecting cyan earrings where green is the dominant channel.
 function cpu(canvas){
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return ()=>false;
  canvas.dataset.renderer='software';
  return (v,w,h,x,y,sw,sh)=>{
   ctx.drawImage(v,x,y,sw,sh,0,0,w,h);
   const frame=ctx.getImageData(0,0,w,h),d=frame.data;
   for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2],k=b-Math.max(g,r);
    if(k<=17)continue;
    if(k>=149){d[i+3]=0;continue}
    const a=Math.min(1,(149-k)/132);
    d[i+3]=255*a;
    const m=(1-a);
    // Unmix the screen colour, then suppress residual blue fringing in the ink.
    d[i]=r/a;
    d[i+1]=Math.max(0,(g-60*m)/a);
    d[i+2]=Math.min(Math.max(0,(b-255*m)/a),Math.max(d[i],d[i+1])+16);
   }
   ctx.putImageData(frame,0,0);
   return true;
  }
 }
 let software;
 function useSoftware(){
  if(software!==undefined)return software;
  try{
   const probe=document.createElement('canvas').getContext('webgl',{failIfMajorPerformanceCaveat:true});
   if(!probe)return software=true;
   const ext=probe.getExtension('WEBGL_debug_renderer_info');
   const adapter=probe.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:probe.RENDERER);
   software=/swiftshader|software|llvmpipe|softpipe|lavapipe/i.test(adapter);
   probe.getExtension('WEBGL_lose_context')?.loseContext();
   return software;
  }catch(e){return software=true}
 }
 function prepare(canvas){
  if(useSoftware())return cpu(canvas);
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,
    preserveDrawingBuffer:true,premultipliedAlpha:true,failIfMajorPerformanceCaveat:true});
  if(!gl)return cpu(canvas);
  const program=gl.createProgram();
  function attach(type,source){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);
   gl.compileShader(shader);
   gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`
   attribute vec2 pos;
   varying vec2 uv;
   uniform vec2 crop;
   void main(){
    gl_Position=vec4(pos,0.,1.);
    uv=0.5+pos*vec2(0.5,-0.5)*crop;
   }`);
  attach(gl.FRAGMENT_SHADER,`
   precision mediump float;
   varying vec2 uv;
   uniform sampler2D src;
   void main(){
    vec3 s=texture2D(src,uv).rgb;
    float k=s.b-max(s.r,s.g);
    float a=clamp((149.-k*255.)/132.,0.,1.);
    vec3 c=clamp(s-(1.-a)*vec3(0.,60./255.,1.),0.,a);
    if(k>.067)c.b=min(c.b,max(c.r,c.g)+a*16./255.);
    gl_FragColor=vec4(c,a);
   }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return ()=>false;
  gl.useProgram(program);
  const loc=gl.getAttribLocation(program,'pos'),crop=gl.getUniformLocation(program,'crop');
  const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault(),{once:true});
  canvas.addEventListener('webglcontextrestored',()=>renderers.delete(canvas),{once:true});
  return (v,w,h,x,y,sw,sh)=>{
   if(gl.isContextLost())return false;
   gl.viewport(0,0,w,h);
   gl.uniform2f(crop,sw/(sw+2*x),sh/(sh+2*y));
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
   gl.drawArrays(gl.TRIANGLES,0,3);
   return true;
  };
 }
 window.shotoPrime=canvas=>{
  if(canvas&&!renderers.has(canvas))renderers.set(canvas,prepare(canvas))
 };
 window.shotoKey=(video,canvas,progress=0)=>{
  if(!video||!canvas||video.readyState<2)return false;
  if(!renderers.has(canvas))renderers.set(canvas,prepare(canvas));
  const vw=video.videoWidth,vh=video.videoHeight;
  if(canvas.dataset.renderer==='software'){
   // Use the on-screen pixel density for the fallback. The GPU path keeps the full master.
   const portrait=vw!==vh;
   const room=Math.min(innerHeight*1.24,innerWidth*1.42);
   const limit=Math.min(vh,canvas.id==="gestureFilm"?(window.shotoMobile?480:560):(window.shotoMobile?600:800),Math.max(480,Math.ceil(room*Math.min(1.9,devicePixelRatio)*1.06/20)*20));
   const cw=portrait?limit*4/5:limit;
   if(canvas.width!==cw)canvas.width=cw;
   if(canvas.height!==limit)canvas.height=limit;
  }
  if(canvas.dataset.renderer!=='software'){
   if(canvas.width!==vw)canvas.width=vw;
   if(canvas.height!==vh)canvas.height=vh
  }
  const w=canvas.width,h=canvas.height;
  if(!(w&&h&&vw&&vh))return false;
  const s=Math.min(vw/w,vh/h),sw=w*s,sh=h*s;
  try{
   return renderers.get(canvas)(video,w,h,(vw-sw)/2,(vh-sh)/2,sw,sh);
  }catch(_){return false}
 };
})();
