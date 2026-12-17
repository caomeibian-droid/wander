const $=id=>document.getElementById(id);
const W=600,H=780,PAGE=`wander-memory-${new URLSearchParams(location.search).get('user')}-${new URLSearchParams(location.search).get('memory')}`;
const blank=()=>({schemaVersion:1,id:PAGE,updatedAt:null,backgroundImage:null,backgroundScale:1,backgroundX:.5,backgroundY:.5,backgroundAspect:1,backgroundIntensity:.25,elements:[]});
let page=blank(),snapshot=blank(),editing=false,selected=null,busy=false;
let loaded=false,loading=false,saving=false;
const pointers=new Map();let gesture=null,dirty=false,replaceTarget=null;
let adjustingBackground=false,backgroundGesture=null;const backgroundPointers=new Map();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const clone=value=>JSON.parse(JSON.stringify(value));
const uuid=()=>{if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;return [...bytes].map((v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('');};
function message(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
function openDB(){return new Promise((resolve,reject)=>{const request=indexedDB.open('wander-memory-collages',1);request.onupgradeneeded=()=>request.result.createObjectStore('pages',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('暂时无法读取本地拼贴。'));});}
async function readLegacyPage(){
 const db=await openDB();
 try{return await new Promise((resolve,reject)=>{const request=db.transaction('pages','readonly').objectStore('pages').get(PAGE);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
 finally{db.close();}
}

function validate(value){
 if(!value||value.schemaVersion!==1||!Array.isArray(value.elements))return blank();
 const result=clone(value);let photos=0,notes=0;
 result.elements=result.elements.filter(e=>e&&typeof e.id==='string'&&['photo','note','handwrittenText'].includes(e.type)&&['x','y','width','height','rotation','zIndex'].every(k=>Number.isFinite(e[k]))&&e.width>0&&e.height>0&&((e.type==='photo'&&++photos<=5&&typeof e.image==='string'&&/^data:image\/jpeg;base64,/.test(e.image))||(e.type==='note'&&++notes<=3&&typeof e.text==='string'&&Array.from(e.text).length<=80)||(e.type==='handwrittenText'&&typeof e.text==='string'&&Array.from(e.text).length<=160)));
 result.backgroundImage=typeof result.backgroundImage==='string'&&/^data:image\/jpeg;base64,/.test(result.backgroundImage)?result.backgroundImage:null;delete result.backgroundFit;result.backgroundScale=Number.isFinite(result.backgroundScale)?clamp(result.backgroundScale,.25,4):1;result.backgroundX=Number.isFinite(result.backgroundX)?clamp(result.backgroundX,-1,2):.5;result.backgroundY=Number.isFinite(result.backgroundY)?clamp(result.backgroundY,-1,2):.5;result.backgroundAspect=Number.isFinite(result.backgroundAspect)&&result.backgroundAspect>0?result.backgroundAspect:1;result.backgroundIntensity=Number.isFinite(result.backgroundIntensity)?clamp(result.backgroundIntensity,0,1):.25;
 result.elements.filter(e=>e.type==='handwrittenText').forEach(e=>{e.fontSize=Number.isFinite(e.fontSize)?clamp(e.fontSize,6,120):22;e.fontFamily=e.fontFamily==='default'?'default':'chenyuluoyan';});
 result.elements.forEach(bound);return result;
}
function bound(e){
 const limit=e.type==='handwrittenText'?8:e.type==='photo'?10:30;e.rotation=clamp(e.rotation,-limit,limit);
 let w=e.width*W,h=e.height*H;const rad=Math.abs(e.rotation)*Math.PI/180;
 let rw=w*Math.cos(rad)+h*Math.sin(rad),rh=h*Math.cos(rad)+w*Math.sin(rad);
 const fit=Math.min(1,(W-20)/rw,(H-20)/rh);if(fit<1){e.width*=fit;e.height*=fit;w*=fit;h*=fit;rw*=fit;rh*=fit;}
 const cx=clamp(e.x*W+w/2,10+rw/2,W-10-rw/2),cy=clamp(e.y*H+h/2,10+rh/2,H-10-rh/2);
 e.x=(cx-w/2)/W;e.y=(cy-h/2)/H;return e;
}
function apply(e){const el=document.querySelector(`[data-id="${CSS.escape(e.id)}"]`);if(!el)return;Object.assign(el.style,{left:`${e.x*100}%`,top:`${e.y*100}%`,width:`${e.width*100}%`,height:`${e.height*100}%`,transform:`rotate(${e.rotation}deg)`,zIndex:e.zIndex});if(e.type==='note')el.style.setProperty('--note-scale',e.width/.4);if(e.type==='handwrittenText'){el.style.setProperty('--handwriting-font',`${e.fontSize/6}cqw`);el.dataset.font=e.fontFamily||'chenyuluoyan';}}
function selection(id){if(id&&adjustingBackground){adjustingBackground=false;renderBackground();}selected=id;for(const node of $('items').children){const active=node.dataset.id===id&&editing;node.classList.toggle('selected',active);node.setAttribute('aria-selected',String(active));}tools();}
function tools(){
 const item=page.elements.find(e=>e.id===selected);
 $('canvas-toolbar').hidden=!editing||!item;$('tools').hidden=!editing||!item;if(!item)return;
 $('rotation').min=item.type==='handwrittenText'?-8:item.type==='photo'?-10:-30;$('rotation').max=item.type==='handwrittenText'?8:item.type==='photo'?10:30;$('rotation').value=item.rotation;$('angle').textContent=`${Number(item.rotation).toFixed(1)}°`;
 $('replace').hidden=item.type!=='photo';$('handwriting-font-label').hidden=item.type!=='handwrittenText';$('handwriting-font').value=item.fontFamily||'chenyuluoyan';
 let edit=$('edit-note');if(!edit){edit=document.createElement('button');edit.id='edit-note';edit.textContent='修改文字';edit.onclick=()=>{const input=document.querySelector('.piece.selected textarea');if(input)input.blur();else{const item=page.elements.find(e=>e.id===selected);if(item?.type==='handwrittenText')editHandwriting(selected);else editNote(selected);};};$('tools').insertBefore(edit,$('delete'));}edit.hidden=item.type==='photo';
}
function counts(){const p=page.elements.filter(e=>e.type==='photo').length,n=page.elements.filter(e=>e.type==='note').length;$('photo-count').textContent=`${p} / 5`;$('photo-limit').textContent=`${p}/5`;$('note-limit').textContent=`${n}/3`;$('add-photo').disabled=busy||p>=5;$('add-note').disabled=busy||n>=3;$('add-handwriting').disabled=busy;$('upload-background').disabled=busy;$('replace-background').disabled=busy;$('default-background').disabled=busy;$('remove-background').disabled=busy;$('adjust-background').disabled=busy;$('background-scale').disabled=busy;$('background-intensity').disabled=busy;$('save').disabled=busy;$('cancel').disabled=busy;$('empty').hidden=page.elements.length>0;$('empty').style.display=page.elements.length?'none':'flex';}
function render(){
 $('items').replaceChildren();
 for(const e of page.elements){const node=document.createElement('div');node.dataset.id=e.id;node.className=`piece ${e.type}${e.tape?' taped':''}`;node.tabIndex=editing?0:-1;node.setAttribute('role','group');node.setAttribute('aria-label',e.type==='photo'?'旅行照片，可拖动调整':e.type==='note'?'旅行便签，可拖动调整':'手写文字，可拖动或双击编辑');
 if(e.type==='photo'){const img=document.createElement('img');img.src=e.image;img.alt='用户上传的旅行照片';img.draggable=false;node.append(img);}
 else{const text=document.createElement('p');text.className='note-text';text.textContent=e.text;node.append(text);node.classList.toggle('medium',e.text.length>30);node.classList.toggle('long',e.text.length>55);}
 for(const type of ['resize','rotate']){const handle=document.createElement('button');handle.type='button';handle.className=`handle ${type}`;handle.dataset.handle=type;handle.setAttribute('aria-label',type==='resize'?'拖动缩放纸片':'拖动旋转纸片');node.append(handle);}
 $('items').append(node);apply(e);}
 $('canvas').classList.toggle('editing',editing);$('edit-strip').hidden=!editing;$('browse-caption').hidden=editing;$('edit').textContent=editing?'正在编辑这一页':'编辑回忆';$('edit').disabled=editing||busy;$('edit').setAttribute('aria-pressed',String(editing));$('instructions')?.remove();counts();selection(selected);renderBackground();parent.postMessage({type:'collage-state',dirty:editing&&dirty,editing},location.origin);
}
function mark(){dirty=true;parent.postMessage({type:'collage-state',dirty:editing&&dirty,editing},location.origin);message('正在整理这一页 · 点击保存，留下当前排版。');}
function fitNote(e){const scale=e.width/.4;const font=(e.text.length>55?14.7:e.text.length>30?16.2:18)*scale;const perLine=Math.max(1,Math.floor((e.width*W-33*scale)/font));const lines=e.text.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(Array.from(line).length/perLine)),0);e.height=clamp((lines*font*1.65+40*scale)/H,.12*scale,.27*scale);bound(e);apply(e);}
function editNote(id){if(!editing)return;const e=page.elements.find(e=>e.id===id&&e.type==='note');if(!e)return;const node=document.querySelector(`[data-id="${CSS.escape(id)}"]`);if(node.querySelector('textarea'))return;selection(id);const input=document.createElement('textarea');input.value=e.text;input.setAttribute('aria-label','便签内容，最多80个字符');input.placeholder='写一句想留住的话…';node.querySelector('.note-text').hidden=true;node.append(input);input.addEventListener('input',()=>{const text=Array.from(input.value).slice(0,80).join('');if(input.value!==text)input.value=text;e.text=text;mark();});addTextDone(node,input);input.addEventListener('blur',()=>{node.querySelector('.text-done')?.remove();fitNote(e);input.remove();const text=node.querySelector('.note-text');text.hidden=false;text.textContent=e.text;node.classList.toggle('medium',e.text.length>30);node.classList.toggle('long',e.text.length>55);});input.addEventListener('keydown',ev=>{if(ev.key==='Escape'||(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey))){ev.preventDefault();input.blur();}});input.focus();}
function compress(file){return new Promise((resolve,reject)=>{
 if(file.size>25*1024*1024)return reject(new Error('单张照片请小于 25MB。'));
 if(!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type))return reject(new Error('请选择 JPG、PNG、WebP、AVIF 或 GIF 图片；HEIC 请先转换为 JPG。'));
 const url=URL.createObjectURL(file),image=new Image();image.onload=()=>{try{const scale=Math.min(1,960/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fffdf6';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',.78);resolve({image:data,aspect:image.naturalWidth/image.naturalHeight});}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error(`无法读取 ${file.name}，请尝试另一张图片。`))};image.src=url;
 });}
async function addPhotos(files){
 if(!editing||busy||!files.length)return;const count=page.elements.filter(e=>e.type==='photo').length;
 if(files.length>5-count){message(`这一页还可以添加 ${5-count} 张照片，请重新选择。`,true);return;}
 busy=true;counts();message('正在把照片收进相纸…');let failures=[];
 const positions=[[.08,.10,-4],[.51,.24,4],[.12,.54,-2],[.53,.64,3],[.32,.35,-5]];
 for(const file of files){try{const data=await compress(file),index=page.elements.filter(e=>e.type==='photo').length;const[x,y,rotation]=positions[index];const width=.39,height=clamp((width*W/data.aspect+27)/H,.18,.43);const e=bound({id:uuid(),type:'photo',x:x+(Math.random()-.5)*.02,y:y+(Math.random()-.5)*.02,width,height,rotation:rotation+(Math.random()-.5),zIndex:Math.max(0,...page.elements.map(e=>e.zIndex))+1,image:data.image,text:'',tape:index%2===0});page.elements.push(e);selected=e.id;dirty=true;}catch(error){failures.push(error.message)}}
 busy=false;render();message(failures.length?failures.join(' '):'照片贴好了 · 拖动、轻转，摆成你喜欢的样子。',Boolean(failures.length));
}
function addNote(){if(!editing||busy||page.elements.filter(e=>e.type==='note').length>=3)return;const i=page.elements.filter(e=>e.type==='note').length;const positions=[[.49,.06],[.05,.40],[.48,.67]];const[x,y]=positions[i];const e=bound({id:uuid(),type:'note',x,y,width:.40,height:.16,rotation:[2,-3,1][i],zIndex:Math.max(0,...page.elements.map(e=>e.zIndex))+1,image:null,text:'',tape:true});page.elements.push(e);selected=e.id;mark();render();editNote(e.id);}
function applyBackgroundGeometry(){
 const image=$('background-image');const aspect=image.naturalWidth&&image.naturalHeight?image.naturalWidth/image.naturalHeight:page.backgroundAspect;const baseWidth=Math.min(W,H*aspect),baseHeight=baseWidth/aspect;
 Object.assign(image.style,{width:`${baseWidth*page.backgroundScale/W*100}%`,height:`${baseHeight*page.backgroundScale/H*100}%`,left:`${page.backgroundX*100}%`,top:`${page.backgroundY*100}%`});
}
function renderBackground(){
 const image=page.backgroundImage;$('canvas-background').hidden=!image;
 if(image){if($('background-image').getAttribute('src')!==image)$('background-image').src=image;applyBackgroundGeometry();$('background-paper').style.backgroundColor=`rgba(250,247,239,${1-page.backgroundIntensity})`;}else{$('background-image').removeAttribute('src');adjustingBackground=false;}
 const adjusting=editing&&adjustingBackground&&Boolean(image);$('canvas').classList.toggle('background-adjusting',adjusting);$('canvas').classList.toggle('original-background',Boolean(image)&&page.backgroundIntensity===1);$('background-adjuster').hidden=!adjusting;$('adjust-background').textContent=adjusting?'完成背景调整':'移动背景';$('adjust-background').setAttribute('aria-pressed',String(adjusting));$('adjust-background').hidden=!editing||!image;
 $('background-settings').hidden=!editing;$('custom-background-options').hidden=!image;$('background-scale').value=Math.round(page.backgroundScale*100);$('background-scale-value').textContent=`${Math.round(page.backgroundScale*100)}%`;$('background-intensity').value=Math.round(page.backgroundIntensity*100);$('default-background').setAttribute('aria-pressed',String(!image));$('upload-background').setAttribute('aria-pressed',String(Boolean(image)));
}
$('background-image').addEventListener('load',applyBackgroundGeometry);
async function uploadBackground(file){
 if(!editing||busy||!file)return;document.activeElement?.blur();busy=true;counts();message('正在把风景轻轻印进纸张…');
 try{const data=await compress(file);page.backgroundImage=data.image;page.backgroundScale=1;page.backgroundX=.5;page.backgroundY=.5;page.backgroundAspect=data.aspect;page.backgroundIntensity=.25;adjustingBackground=true;selection(null);renderBackground();mark();}catch(error){message(error.message,true);}finally{busy=false;counts();}
}
function clearBackground(){if(!editing||busy)return;page.backgroundImage=null;page.backgroundScale=1;page.backgroundX=.5;page.backgroundY=.5;page.backgroundAspect=1;page.backgroundIntensity=.25;adjustingBackground=false;renderBackground();mark();}
function addTextDone(node,input){
 const done=document.createElement('button');done.type='button';done.className='text-done';done.textContent='写好了';done.setAttribute('aria-label','完成文字输入');done.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();});done.addEventListener('click',event=>{event.stopPropagation();input.blur();node.focus({preventScroll:true});});node.append(done);if(node.getBoundingClientRect().top-$('canvas').getBoundingClientRect().top<42){done.style.bottom='auto';done.style.top='calc(100% + 8px)';}
}
const backgroundLayer=$('background-adjuster');
function resetBackgroundGesture(){const pts=[...backgroundPointers.values()];if(!pts.length){backgroundGesture=null;return;}backgroundGesture={x:page.backgroundX,y:page.backgroundY,scale:page.backgroundScale,center:{x:pts.reduce((n,p)=>n+p.x,0)/pts.length,y:pts.reduce((n,p)=>n+p.y,0)/pts.length},distance:pts.length>1?Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y):0};}
backgroundLayer.addEventListener('pointerdown',event=>{if(!editing||!adjustingBackground||event.button>0)return;event.stopPropagation();backgroundPointers.set(event.pointerId,localPoint(event));backgroundLayer.setPointerCapture(event.pointerId);resetBackgroundGesture();});
backgroundLayer.addEventListener('pointermove',event=>{if(!backgroundGesture||!backgroundPointers.has(event.pointerId))return;event.stopPropagation();backgroundPointers.set(event.pointerId,localPoint(event));const pts=[...backgroundPointers.values()],g=backgroundGesture,cx=pts.reduce((n,p)=>n+p.x,0)/pts.length,cy=pts.reduce((n,p)=>n+p.y,0)/pts.length;page.backgroundX=clamp(g.x+(cx-g.center.x)/W,-1,2);page.backgroundY=clamp(g.y+(cy-g.center.y)/H,-1,2);if(pts.length>1&&g.distance)page.backgroundScale=clamp(g.scale*Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)/g.distance,.25,4);renderBackground();mark();});
for(const name of ['pointerup','pointercancel','lostpointercapture'])backgroundLayer.addEventListener(name,event=>{event.stopPropagation();if(!backgroundPointers.delete(event.pointerId))return;if(backgroundLayer.hasPointerCapture(event.pointerId))backgroundLayer.releasePointerCapture(event.pointerId);resetBackgroundGesture();});
const handwritingMeasure=document.createElement('div');
Object.assign(handwritingMeasure.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',pointerEvents:'none',width:'max-content',maxWidth:`${W-40}px`,height:'auto',whiteSpace:'pre-wrap',overflowWrap:'anywhere',padding:'0',margin:'0',border:'0',letterSpacing:'0',fontWeight:'400',fontSynthesis:'none'});document.body.append(handwritingMeasure);
function fitHandwriting(e){
 const family=e.fontFamily==='default'?'"KaiTi","STKaiti","Kaiti SC",cursive':'"WanderChenYuluoyan","KaiTi","STKaiti","Noto Sans CJK SC","PingFang SC","Microsoft YaHei","Noto Sans Symbols 2","Segoe UI Symbol",sans-serif';
 e.wrapWidth=Number.isFinite(e.wrapWidth)?clamp(e.wrapWidth,10,5600):W-40;handwritingMeasure.style.maxWidth=`${e.wrapWidth}px`;handwritingMeasure.style.font=`400 ${e.fontSize}px/1.65 ${family}`;handwritingMeasure.textContent=e.text||'写一句旅途里的话…';const rect=handwritingMeasure.getBoundingClientRect();const padding=e.fontSize*8/22;e.width=(rect.width+padding)/W;e.height=(rect.height+padding)/H;const oldWidth=e.width;bound(e);const fit=e.width/oldWidth;e.fontSize*=fit;e.wrapWidth*=fit;apply(e);
}
function fitLoadedHandwriting(){const loaded=[...document.fonts].some(f=>f.family==='WanderChenYuluoyan'&&f.status==='loaded');for(const e of page.elements)if(e.type==='handwrittenText'&&(e.fontFamily==='default'||loaded))fitHandwriting(e);}
document.fonts.ready.then(fitLoadedHandwriting);
document.fonts.addEventListener('loadingdone',fitLoadedHandwriting);
function editHandwriting(id){
 if(!editing)return;const e=page.elements.find(e=>e.id===id&&e.type==='handwrittenText');if(!e)return;document.activeElement?.blur();const node=document.querySelector(`[data-id="${CSS.escape(id)}"]`);if(node.querySelector('textarea'))return;selection(id);fitHandwriting(e);const input=document.createElement('textarea');input.value=e.text;input.placeholder='写一句旅途里的话…';input.setAttribute('aria-label','手写文字，最多160个字符');node.querySelector('.note-text').hidden=true;node.append(input);node.classList.add('writing');addTextDone(node,input);
 input.addEventListener('input',()=>{const text=Array.from(input.value).slice(0,160).join('');if(input.value!==text)input.value=text;e.text=text;fitHandwriting(e);mark();});
 input.addEventListener('blur',()=>{fitHandwriting(e);input.remove();node.classList.remove('writing');const text=node.querySelector('.note-text');text.hidden=false;text.textContent=e.text;node.querySelector('.text-done')?.remove();});
 input.addEventListener('keydown',ev=>{if(ev.key==='Escape'||(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey))){ev.preventDefault();input.blur();}});input.focus();
}
function addHandwriting(){
 if(!editing||busy)return;document.activeElement?.blur();const e=bound({id:uuid(),type:'handwrittenText',text:'',x:.12,y:.30,width:.56,height:.09,fontSize:22,fontFamily:'chenyuluoyan',rotation:-2,zIndex:Math.max(0,...page.elements.map(e=>e.zIndex))+1});page.elements.push(e);selected=e.id;mark();render();editHandwriting(e.id);
}
function localPoint(e){const rect=$('canvas').getBoundingClientRect();return{x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height};}
function resetGesture(kind='drag'){
 const e=page.elements.find(e=>e.id===selected);if(!e||!pointers.size){gesture=null;return;}
 const pts=[...pointers.values()];const center={x:pts.reduce((n,p)=>n+p.x,0)/pts.length,y:pts.reduce((n,p)=>n+p.y,0)/pts.length};
 gesture={kind,start:clone(e),point:pts[0],center,distance:pts.length>1?Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y):0,angle:pts.length>1?Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x):0};
}
$('canvas').addEventListener('pointerdown',event=>{
 if(!editing||event.button>0||event.target.closest('textarea,.text-done'))return;
 const target=event.target.closest('.piece');if(!target){selection(null);return;}
 if(selected!==target.dataset.id){pointers.clear();selection(target.dataset.id);}
 pointers.set(event.pointerId,localPoint(event));$('canvas').setPointerCapture(event.pointerId);resetGesture(event.target.dataset.handle||'drag');
});
$('canvas').addEventListener('pointermove',event=>{
 if(!gesture||!pointers.has(event.pointerId))return;
 pointers.set(event.pointerId,localPoint(event));const current=page.elements.find(e=>e.id===selected);if(!current)return;
 const pts=[...pointers.values()],g=gesture,start=g.start;const center={x:pts.reduce((n,p)=>n+p.x,0)/pts.length,y:pts.reduce((n,p)=>n+p.y,0)/pts.length};
 Object.assign(current,clone(start));
 if(pts.length>1&&g.distance>0){const distance=Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y);let angle=Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x)-g.angle;angle=Math.atan2(Math.sin(angle),Math.cos(angle));const scale=clamp(distance/g.distance,(current.type==='handwrittenText'?6/start.fontSize:.22/start.width),(current.type==='handwrittenText'?120/start.fontSize:.65/start.width));current.width=start.width*scale;current.height=start.height*scale;current.x=start.x+(center.x-g.center.x)/W-(current.width-start.width)/2;current.y=start.y+(center.y-g.center.y)/H-(current.height-start.height)/2;current.rotation=start.rotation+angle*180/Math.PI;}
 else if(g.kind==='resize'){const cx=(start.x+start.width/2)*W,cy=(start.y+start.height/2)*H;const oldDistance=Math.hypot(g.point.x-cx,g.point.y-cy),newDistance=Math.hypot(pts[0].x-cx,pts[0].y-cy),scale=clamp(newDistance/Math.max(1,oldDistance),(current.type==='handwrittenText'?6/start.fontSize:.22/start.width),(current.type==='handwrittenText'?120/start.fontSize:.65/start.width));current.width=start.width*scale;current.height=start.height*scale;current.x=start.x-(current.width-start.width)/2;current.y=start.y-(current.height-start.height)/2;}
 else if(g.kind==='rotate'){const cx=(start.x+start.width/2)*W,cy=(start.y+start.height/2)*H;let delta=Math.atan2(pts[0].y-cy,pts[0].x-cx)-Math.atan2(g.point.y-cy,g.point.x-cx);delta=Math.atan2(Math.sin(delta),Math.cos(delta));current.rotation=start.rotation+delta*180/Math.PI;}
 else{current.x=start.x+(center.x-g.center.x)/W;current.y=start.y+(center.y-g.center.y)/H;}
 bound(current);if(current.type==='handwrittenText'){const ratio=current.width/start.width;current.fontSize=start.fontSize*ratio;current.wrapWidth=(start.wrapWidth||W-40)*ratio;}apply(current);tools();dirty=true;
});
function pointerEnd(event){if(!pointers.has(event.pointerId))return;pointers.delete(event.pointerId);if($('canvas').hasPointerCapture(event.pointerId))$('canvas').releasePointerCapture(event.pointerId);resetGesture();if(!pointers.size){const e=page.elements.find(e=>e.id===selected);if(e?.type==='handwrittenText')fitHandwriting(e);}if(!pointers.size&&dirty){mark();message('排版已调整 · 点击保存，留下这一刻。');}}
for(const name of['pointerup','pointercancel','lostpointercapture'])$('canvas').addEventListener(name,pointerEnd);
$('canvas').addEventListener('dblclick',event=>{const node=event.target.closest('.note,.handwrittenText')||(selected&&document.querySelector(`.handwrittenText[data-id="${CSS.escape(selected)}"]`));if(node){if(node.classList.contains('handwrittenText'))editHandwriting(node.dataset.id);else editNote(node.dataset.id);}});
$('canvas').addEventListener('focusin',event=>{const node=event.target.closest('.piece');if(editing&&node)selection(node.dataset.id);});
$('canvas').addEventListener('keydown',event=>{
 if(!editing||event.target.closest('textarea,.text-done'))return;
 if(event.key==='Escape'){selection(null);return;}
 const e=page.elements.find(e=>e.id===selected);if(!e)return;const step=event.shiftKey?8:2;
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();e.x+=({'ArrowLeft':-step,'ArrowRight':step}[event.key]||0)/W;e.y+=({'ArrowUp':-step,'ArrowDown':step}[event.key]||0)/H;bound(e);apply(e);mark();}
});
$('edit').onclick=()=>{if(!loaded){requestLoad();return;}snapshot=clone(page);editing=true;dirty=false;selected=null;render();message('照片和便签都可缩放、旋转 · 拖动纸角或使用双指，在留白处滑动页面。');};
$('add-photo').onclick=()=>$('files').click();$('files').onchange=async event=>{await addPhotos([...event.target.files]);event.target.value='';};
$('add-note').onclick=addNote;
$('add-handwriting').onclick=addHandwriting;
$('upload-background').onclick=$('replace-background').onclick=()=>$('background-file').click();
$('background-file').onchange=async event=>{const file=event.target.files[0];event.target.value='';await uploadBackground(file);};
$('default-background').onclick=$('remove-background').onclick=clearBackground;
$('adjust-background').onclick=()=>{document.activeElement?.blur();adjustingBackground=!adjustingBackground;selection(null);renderBackground();};
$('background-scale').oninput=()=>{if(!editing||busy)return;adjustingBackground=true;selection(null);page.backgroundScale=Number($('background-scale').value)/100;renderBackground();mark();};
$('handwriting-font').onchange=()=>{const e=page.elements.find(e=>e.id===selected&&e.type==='handwrittenText');if(!e)return;e.fontFamily=$('handwriting-font').value;fitHandwriting(e);mark();};
$('background-intensity').oninput=()=>{if(!editing||busy)return;page.backgroundIntensity=Number($('background-intensity').value)/100;renderBackground();mark();};
$('rotation').oninput=()=>{const e=page.elements.find(e=>e.id===selected);if(!e)return;e.rotation=Number($('rotation').value);bound(e);apply(e);tools();mark();};
function reorder(front){const e=page.elements.find(e=>e.id===selected);if(!e)return;const ordered=page.elements.filter(i=>i.id!==selected).sort((a,b)=>a.zIndex-b.zIndex);if(front)ordered.push(e);else ordered.unshift(e);ordered.forEach((item,index)=>{item.zIndex=index+1;apply(item)});mark();}
$('front').onclick=()=>reorder(true);$('back').onclick=()=>reorder(false);
$('delete').onclick=()=>{if(!selected)return;page.elements=page.elements.filter(e=>e.id!==selected);selected=null;mark();render();};
$('replace').onclick=()=>{replaceTarget=selected;$('replacement').click();};
$('replacement').onchange=async event=>{const file=event.target.files[0],e=page.elements.find(e=>e.id===replaceTarget);event.target.value='';if(!file||!e||busy)return;busy=true;counts();try{const data=await compress(file);e.image=data.image;mark();}catch(error){message(error.message,true)}finally{busy=false;render();}};
$('cancel').onclick=()=>{if(dirty&&!confirm('放下这次修改，恢复上一次保存的排版？'))return;page=clone(snapshot);adjustingBackground=false;editing=false;dirty=false;selected=null;render();message('已恢复上一次保存的回忆。');};

function send(type, data={}){parent.postMessage({type,...data},location.origin);}
function requestLoad(){
 if(loaded||loading||parent===window)return;
 loading=true;
 $('edit').disabled=true;
 message('正在读取这一页…');
 send('collage-load');
}
async function loadDocument(document){
 if(loaded)return;
 page=validate(document);
 snapshot=clone(page);
 if(!document){
  let local;
  try{local=validate(await readLegacyPage());}catch{/* Optional import can be unavailable. */}
  if((local?.backgroundImage||local?.elements.length)&&confirm('发现本机旧版拼贴。是否载入到编辑器？点击「保存」后才会同步到服务器。')){
   page=local;
   editing=true;
   dirty=true;
  }
 }
 loaded=true;
 loading=false;
 render();
 fitLoadedHandwriting();
 message(editing?'旧版拼贴已载入，点击「保存」同步到服务器。':document?'已翻开服务器保存的这一页。':'这一页还是空白 · 点「编辑回忆」，开始收集瞬间。');
}
$('save').onclick=()=>{
 if(busy||!loaded)return;
 document.activeElement?.blur();
 busy=true;
 saving=true;
 counts();
 document.querySelector('.right-page').inert=true;
 message('正在保存这一页…');
 send('collage-save',{collage:clone(page)});
};
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==parent)return;
 const data=event.data;
 if(data?.type==='collage-connect'){
  if(loading)send('collage-load');
  else requestLoad();
 }
 if(data?.type==='collage-loaded'&&loading)void loadDocument(data.collage);
 if(data?.type==='collage-load-error'&&loading){
  loading=false;
  $('edit').textContent='重新加载拼贴';
  $('edit').disabled=false;
  message(data.error,true);
 }
 if(saving&&(data?.type==='collage-saved'||data?.type==='collage-save-error')){
  saving=false;
  busy=false;
  document.querySelector('.right-page').inert=false;
  if(data.type==='collage-saved'){
   page=data.collage;
   snapshot=clone(page);
   adjustingBackground=false;
   editing=false;
   dirty=false;
   selected=null;
   render();
   message('这一页已保存，其他设备登录后也能查看。');
  }else{
   counts();
   message(data.error,true);
  }
 }
});

window.addEventListener('beforeunload',event=>{if(editing&&dirty){event.preventDefault();event.returnValue='';}});
requestLoad();

window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===parent&&event.data?.type==='collage-state-request')parent.postMessage({type:'collage-state',dirty:editing&&dirty,editing},location.origin);});
setInterval(()=>parent.postMessage({type:'collage-state',dirty:editing&&dirty,editing},location.origin),250);
