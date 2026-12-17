const scene=document.querySelector('.scene');
const seal=document.querySelector('.seal'),tickets=document.querySelector('.ticket-group'),postcard=document.querySelector('.postcard'),contents=document.querySelector('.contents-window');
const frontPlane=document.querySelector('.flap-front-plane'),rearPlane=document.querySelector('.flap-rear-plane');
const frontFlap=frontPlane.querySelector('.flap'),rearFlap=rearPlane.querySelector('.flap');
const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?1:2000;
let progress=0,target=0,frame=0,lastTime=0;
const clamp=v=>Math.max(0,Math.min(1,v));
function bezier(x,x1,y1,x2,y2){let lo=0,hi=1,t=.5;for(let i=0;i<18;i++){t=(lo+hi)/2;const v=3*(1-t)*(1-t)*t*x1+3*(1-t)*t*t*x2+t*t*t;if(v<x)lo=t;else hi=t;}return 3*(1-t)*(1-t)*t*y1+3*(1-t)*t*t*y2+t*t*t;}
const phase=(p,a,b)=>clamp((p-a)/(b-a));
function paint(){
 const p=progress;
 let angle=0;
 if(p>=.15&&p<.53)angle=-178*bezier(phase(p,.15,.53),.3,.05,.2,1);
 else if(p>=.53&&p<.64)angle=-178+5*bezier(phase(p,.53,.64),.3,0,.3,1);
 else if(p>=.64)angle=-173-3*bezier(phase(p,.64,.72),.3,0,.3,1);
 const transform=`rotateX(${angle}deg)`;frontFlap.style.transform=transform;rearFlap.style.transform=transform;
 const front=angle>=-90;frontPlane.style.opacity=front?'1':'0';rearPlane.style.opacity=front?'0':'1';
 const ticketLift=bezier(phase(p,.42,1),.25,.08,.22,1),postLift=bezier(phase(p,.44,1),.25,.08,.22,1);
 tickets.style.transform=`translateY(${-37*ticketLift}%) rotate(${-6-ticketLift}deg)`;
 postcard.style.transform=`translateY(${-49*postLift}%) rotate(${5-postLift}deg)`;
 const fade=bezier(phase(p,.13,.23),.3,0,.3,1),jiggle=p<.13?Math.sin(p/.13*Math.PI*2)*-4:0;
 seal.style.opacity=String(1-fade);seal.style.transform=`translateY(${-8*fade}px) rotate(${jiggle}deg) scale(${1-.2*fade})`;
 contents.style.clipPath=`inset(${10-110*phase(p,.18,.42)}% -100% 9% -100%)`;
 scene.dataset.progress=p.toFixed(6);
}
function tick(now){const elapsed=lastTime?Math.min(32,Math.max(0,now-lastTime)):0;lastTime=now;const step=elapsed/duration;progress=target>progress?Math.min(target,progress+step):Math.max(target,progress-step);paint();if(progress!==target)frame=requestAnimationFrame(tick);else{frame=0;lastTime=0;}}
scene.disabled=true;paint();
Promise.all([...document.images].map(img=>img.decode())).then(()=>{scene.disabled=false;}).catch(()=>{scene.disabled=false;});
scene.addEventListener('click',()=>{target=target===1?0:1;scene.setAttribute('aria-expanded',String(target===1));scene.setAttribute('aria-label',target?'收起旅行纪念物并闭合信封':'打开旅行纪念物信封');if(!frame){lastTime=0;frame=requestAnimationFrame(tick);}});
