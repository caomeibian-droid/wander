/* global matchMedia, devicePixelRatio, document, performance, requestAnimationFrame, cancelAnimationFrame, Image, ResizeObserver, window, IntersectionObserver, console */
import * as THREE from 'three';
export async function mountMemoryWater(stage,slot,imageUrl,draw){

const status={textContent:''};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)').matches;
const vertex = `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`;

// RG = current / previous height; B = accumulated wave-exposed ink.
// A second render target is always used for writing (never read/write one texture).
const simulationFragment = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform float uAspect;
uniform vec4 uFrom[12];
uniform vec4 uTo[12];
uniform int uCount;
float distanceToStroke(vec2 p, vec2 a, vec2 b){
  vec2 ab=b-a; float t=clamp(dot(p-a,ab)/max(dot(ab,ab),.000001),0.,1.);
  return length(p-a-ab*t);
}
void main(){
  vec4 s=texture2D(uState,vUv);
  float l=texture2D(uState,vUv-vec2(uTexel.x,0.)).r;
  float r=texture2D(uState,vUv+vec2(uTexel.x,0.)).r;
  float d=texture2D(uState,vUv-vec2(0.,uTexel.y)).r;
  float t=texture2D(uState,vUv+vec2(0.,uTexel.y)).r;
  float lap=l+r+d+t-4.*s.r;
  float height=(2.*s.r-s.g+.43*lap)*.990;
  for(int i=0;i<12;i++){
    if(i>=uCount) break;
    vec2 p=vUv*vec2(uAspect,1.);
    vec2 a=uFrom[i].xy*vec2(uAspect,1.);
    vec2 b=uTo[i].xy*vec2(uAspect,1.);
    float q=distanceToStroke(p,a,b)/uTo[i].z;
    // A soft zero-mean pressure footprint, not an analytic circular ripple.
    float pressure=exp(-q*q*2.5)-.24*exp(-q*q*.60);
    height+=pressure*uFrom[i].z;
  }
  float edge=min(min(vUv.x,1.-vUv.x)*uAspect,min(vUv.y,1.-vUv.y));
  height*=mix(.82,1.,smoothstep(0.,.07,edge));
  height=clamp(height,-1.,1.);
  float energy=abs(height)+abs(height-s.r)*1.5+length(vec2(r-l,t-d))*.8;
  float reveal=s.b*.996;
  reveal+=(1.-reveal)*smoothstep(.005,.045,energy)*.11;
  gl_FragColor=vec4(height,s.r,clamp(reveal,0.,1.),1.);
}`;
const surfaceFragment = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uState;
uniform sampler2D uBackground;
uniform sampler2D uInk;
uniform vec2 uTexel;
uniform float uAspect;
uniform float uRefract;
uniform float uDebug;
uniform float uReduced;
uniform float uTime;
void main(){
  vec4 state=texture2D(uState,vUv);
  float l=texture2D(uState,vUv-vec2(uTexel.x,0.)).r;
  float r=texture2D(uState,vUv+vec2(uTexel.x,0.)).r;
  float b=texture2D(uState,vUv-vec2(0.,uTexel.y)).r;
  float t=texture2D(uState,vUv+vec2(0.,uTexel.y)).r;
    vec2 slope=vec2(r-l,t-b);
  // Very broad, low-amplitude background swells, independent of ink exposure.
  if(uReduced<.5){
    vec2 p=vUv*vec2(uAspect,1.);
    slope+=vec2(cos(p.x*5.+p.y*3.-uTime*.48)*.032+cos(p.x*2.-p.y*7.+uTime*.34)*.017,
                cos(p.x*5.+p.y*3.-uTime*.48)*.024-cos(p.x*2.-p.y*7.+uTime*.34)*.030);
  }
  // Refraction is an actual background texture lookup at displaced UVs.
  vec2 shift=vec2(slope.x/uAspect,slope.y)*.125*uRefract;
  float water=1.-smoothstep(.46,.64,vUv.y);
  shift*=water;
  vec2 uv=clamp(vUv+shift,vec2(.001),vec2(.999));
  vec3 base=texture2D(uBackground,uv).rgb;
  vec3 normal=normalize(vec3(-slope.x*6.,-slope.y*6.,1.));
  vec3 light=normalize(vec3(-.32,.6,.92));
  float diffuse=dot(normal,light)-dot(vec3(0.,0.,1.),light);
  float curvature=l+r+t+b-4.*state.r;
  float shimmer=diffuse*.16+clamp(-curvature*.20,-.035,.035);
    base+=vec3(.80,.91,1.)*shimmer*water;
  // Broad crossing refractive ribbons remain visible over the pale lake.
  // They are restricted to water; no rings and no automatic ink exposure.
  if(uReduced<.5){
    vec2 p=vUv*vec2(uAspect,1.);
    float wander=sin(uTime*.19+p.x*2.3)*.65+sin(uTime*.31-p.x*3.7+p.y*4.)*.40;
    float a=p.y*43.+sin(p.x*4.2+sin(uTime*.17)*.7)*1.8-uTime*.82+wander;
    float b=p.y*29.-sin(p.x*3.1+sin(uTime*.23)*.8)*1.5-uTime*.56-wander*.65;
    float ribbon=pow(.5+.5*sin(a),5.);
    float secondary=pow(.5+.5*sin(b),7.);
    float variation=.68+.32*sin(p.x*3.3+p.y*5.+sin(uTime*.21));
    float lightBand=(ribbon*.047+secondary*.028)*variation;
    float trough=(sin(a-.8)+sin(b-.5))*.009;
    float lakeMask=(1.-smoothstep(.40,.56,vUv.y))*smoothstep(.015,.14,vUv.y);
    base+=(vec3(.90,.96,1.)*lightBand+vec3(.68,.80,.90)*trough)*lakeMask;
  }
  // Reveal is the advected/accumulated exposure in the same GPU wave field.
  float inkVisibility=smoothstep(.12,.76,state.b);
  if(uReduced>.5) inkVisibility=1.;
  vec4 ink=texture2D(uInk,clamp(vUv+shift*.40,vec2(0.),vec2(1.)));
  base=mix(base,ink.rgb,ink.a*inkVisibility*.94);
  float edge=smoothstep(0.,.025,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
  if(uDebug>.5){
    vec3 heightColor=vec3(.48)+vec3(state.r*.8,state.r*.65,state.r*.40);
    base=mix(heightColor,vec3(.38,.63,.70),state.b*.40);
    edge=1.;
  }
  gl_FragColor=vec4(base,mix(.0,1.,edge));
}`;

let renderer, geometry, computeMaterial, surfaceMaterial, read, write, frame=0;
let backgroundTexture, inkTexture, image;
let width=1,height=1,simWidth=1,simHeight=1,disposed=false,visible=true;
let accumulator=0,lastTime=0,activeUntil=0;
let contextLost=false,resizeObserver,intersectionObserver;
const queue=[],pointers=new Map(),listeners=[];
const simScene=new THREE.Scene(),scene=new THREE.Scene();
const camera=new THREE.Camera();
const from=Array.from({length:12},()=>new THREE.Vector4(-1,-1,0,0));
const to=Array.from({length:12},()=>new THREE.Vector4(-1,-1,.02,0));
function on(target,event,handler,options){if(target===stage && /^(pointer|touch)/.test(event))target=stage.parentElement;target.addEventListener(event,handler,options);listeners.push(()=>target.removeEventListener(event,handler,options));}
function fail(){ slot.dataset.unavailable='true'; }
function makeTarget(){return new THREE.WebGLRenderTarget(simWidth,simHeight,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});}
function clearTargets(){for(const target of[read,write]){renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.clear();}renderer.setRenderTarget(null);}
function drawBackground(){
  const dpr=Math.min(devicePixelRatio||1,coarse?1.5:2);
  const canvas=document.createElement('canvas');canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  draw(ctx,width,height,image,false);
  backgroundTexture?.dispose();backgroundTexture=new THREE.CanvasTexture(canvas);backgroundTexture.colorSpace=THREE.NoColorSpace;surfaceMaterial.uniforms.uBackground.value=backgroundTexture;
  const ink=document.createElement('canvas');ink.width=canvas.width;ink.height=canvas.height;const text=ink.getContext('2d');text.scale(dpr,dpr);
  draw(text,width,height,image,true);
  inkTexture?.dispose();inkTexture=new THREE.CanvasTexture(ink);inkTexture.colorSpace=THREE.NoColorSpace;surfaceMaterial.uniforms.uInk.value=inkTexture;
}
function resize(){
  if(disposed||contextLost||!renderer) return;
  const rect=stage.getBoundingClientRect();width=rect.width;height=rect.height;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,coarse?1.5:2));renderer.setSize(width,height,false);
  const longest=coarse?224:384;simWidth=Math.max(96,Math.round(longest*Math.min(1,width/height)));simHeight=Math.max(96,Math.round(simWidth*height/width));
  read?.dispose();write?.dispose();read=makeTarget();write=makeTarget();clearTargets();
  computeMaterial.uniforms.uTexel.value.set(1/simWidth,1/simHeight);computeMaterial.uniforms.uAspect.value=width/height;
  surfaceMaterial.uniforms.uTexel.value.copy(computeMaterial.uniforms.uTexel.value);surfaceMaterial.uniforms.uAspect.value=width/height;
  surfaceMaterial.uniforms.uState.value=read.texture;queue.length=0;pointers.clear();accumulator=0;
  drawBackground();render();wake();status.textContent=reducedMotion.matches?'减少动态已开启 · 静态文字':'WebGL 高度场就绪 · 轻划湖面';
}
function render(){surfaceMaterial.uniforms.uTime.value=performance.now()/1000;renderer.setRenderTarget(null);surfaceMaterial.uniforms.uState.value=read.texture;renderer.render(scene,camera);}
function step(){
  const count=Math.min(12,queue.length);
  for(let i=0;i<count;i++){const p=queue.shift();from[i].set(p.ax,p.ay,p.strength,0);to[i].set(p.x,p.y,p.radius,0);}
  computeMaterial.uniforms.uCount.value=count;computeMaterial.uniforms.uState.value=read.texture;
  renderer.setRenderTarget(write);renderer.render(simScene,camera);[read,write]=[write,read];
}
function tick(now){
  frame=0;if(disposed||contextLost||document.hidden||!visible||reducedMotion.matches)return;
  accumulator+=Math.min((now-lastTime)/1000,.05);lastTime=now;
  let iterations=0;while(accumulator>=1/60&&iterations<3){step();accumulator-=1/60;iterations++;}
  render();frame=requestAnimationFrame(tick);
}
function wake(){if(!frame&&!disposed&&!contextLost&&visible&&!document.hidden&&!reducedMotion.matches){lastTime=performance.now();frame=requestAnimationFrame(tick);}}
function enqueue(event){
  if(reducedMotion.matches||disposed||contextLost)return;
  const rect=stage.getBoundingClientRect();const x=(event.clientX-rect.left)/rect.width,y=1-(event.clientY-rect.top)/rect.height;
  if(x<0||x>1||y<0||y>1||y>1){pointers.delete(event.pointerId);return;}
  const now=performance.now(),last=pointers.get(event.pointerId);
  const distance=last?Math.hypot((x-last.x)*width,(y-last.y)*height):0;
  if(last&&distance<1.2)return;
  const speed=last?Math.min(2.5,distance/Math.max(8,now-last.time)):.2;
  const radius=.023+Math.min(.014,speed*.006);
  queue.push({ax:last?.x??x,ay:last?.y??y,x,y,strength:.032+speed*.032,radius});
  if(queue.length>60)queue.splice(0,queue.length-60);
  pointers.set(event.pointerId,{x,y,time:now});activeUntil=now+24000;wake();
}
function reset(){if(!renderer||contextLost)return;queue.length=0;pointers.clear();clearTargets();accumulator=0;activeUntil=0;cancelAnimationFrame(frame);frame=0;render();}
function syncMotion(){reset();surfaceMaterial.uniforms.uReduced.value=reducedMotion.matches?1:0;render();wake();status.textContent=reducedMotion.matches?'减少动态已开启 · 静态文字':'WebGL 高度场就绪 · 轻划湖面';}
function dispose(){
  if(disposed)return;disposed=true;cancelAnimationFrame(frame);listeners.forEach(remove=>remove());resizeObserver?.disconnect();intersectionObserver?.disconnect();
  read?.dispose();write?.dispose();backgroundTexture?.dispose();inkTexture?.dispose();geometry?.dispose();computeMaterial?.dispose();surfaceMaterial?.dispose();renderer?.dispose();renderer?.domElement.remove();queue.length=0;pointers.clear();
}
try{
  image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=imageUrl;});
  if(disposed)return dispose;
  renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:coarse?'low-power':'high-performance',preserveDrawingBuffer:false});
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw new Error('当前设备不支持浮点高度场渲染');
  renderer.setClearColor(0x000000,0);slot.append(renderer.domElement);
  geometry=new THREE.PlaneGeometry(2,2);
  computeMaterial=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:simulationFragment,uniforms:{uState:{value:null},uTexel:{value:new THREE.Vector2()},uAspect:{value:1},uFrom:{value:from},uTo:{value:to},uCount:{value:0}},depthTest:false,depthWrite:false});
  surfaceMaterial=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:surfaceFragment,uniforms:{uState:{value:null},uBackground:{value:null},uInk:{value:null},uTexel:{value:new THREE.Vector2()},uAspect:{value:1},uDebug:{value:0},uRefract:{value:1},uTime:{value:0},uReduced:{value:reducedMotion.matches?1:0}},transparent:true,depthTest:false,depthWrite:false});
  simScene.add(new THREE.Mesh(geometry,computeMaterial));scene.add(new THREE.Mesh(geometry,surfaceMaterial));
  resize();
  // Passive Pointer Events: no pointer capture or preventDefault; pan-y remains native.
  on(stage,'pointermove',e=>{const points=e.getCoalescedEvents?.();for(const point of points?.length?points:[e])enqueue(point);},{passive:true});
  on(stage,'pointerdown',enqueue,{passive:true});
    let nativeTouchScroll=false;
  for(const name of['pointerleave','pointerup','pointercancel'])on(stage,name,e=>{pointers.delete(e.pointerId);if(name==='pointercancel'&&e.pointerType==='touch')nativeTouchScroll=true;},{passive:true});
  // Browsers cancel Pointer Events when native pan-y begins. A passive Touch
  // supplement continues the same wave input during that native scroll.
  on(stage,'touchstart',()=>{nativeTouchScroll=false;},{passive:true});
  on(stage,'touchmove',e=>{if(nativeTouchScroll)for(const touch of e.touches)enqueue({clientX:touch.clientX,clientY:touch.clientY,pointerId:`touch-${touch.identifier}`});},{passive:true});
  on(stage,'touchend',()=>{nativeTouchScroll=false;for(const key of pointers.keys())if(typeof key==='string')pointers.delete(key);},{passive:true});
  on(stage,'touchcancel',()=>{nativeTouchScroll=false;pointers.clear();},{passive:true});
  on(reducedMotion,'change',syncMotion);
  on(document,'visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else if(performance.now()<activeUntil)wake();else {reset();wake();}});
  on(renderer.domElement,'webglcontextlost',e=>{e.preventDefault();contextLost=true;cancelAnimationFrame(frame);frame=0;status.textContent='WebGL 连接中断，等待恢复…';});
  on(renderer.domElement,'webglcontextrestored',()=>{contextLost=false;resize();});
  let resizeFrame=0;resizeObserver=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize);});resizeObserver.observe(stage);
  on(window,'resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize);});
  listeners.push(()=>cancelAnimationFrame(resizeFrame));
  intersectionObserver=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){if(performance.now()<activeUntil)wake();else {reset();wake();}}else{cancelAnimationFrame(frame);frame=0;}},{threshold:0});intersectionObserver.observe(stage);
  on(window,'pagehide',e=>{if(!e.persisted)dispose();});
}catch(error){console.warn('Memory water unavailable',error);dispose();fail(`无法启动真实 WebGL 水面：${error.message}。请使用支持 WebGL 2 的浏览器。`);}









return dispose;
}


