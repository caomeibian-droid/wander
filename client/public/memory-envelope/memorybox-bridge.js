const envelopeButton=document.querySelector('.scene');let permitClose=false,lastProgress=-1;
function send(type){parent.postMessage({type},location.origin)}
envelopeButton.addEventListener('click',event=>{if(!permitClose&&envelopeButton.getAttribute('aria-expanded')==='true'){event.stopImmediatePropagation();send('memorybox-close-request');}else if(!permitClose)send('memorybox-opening')},true);
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='memorybox-close')return;if(envelopeButton.getAttribute('aria-expanded')==='true'){permitClose=true;envelopeButton.click();permitClose=false}else send('memorybox-closed')});
setInterval(()=>{const progress=Number(envelopeButton.dataset.progress);if(progress===lastProgress)return;lastProgress=progress;if(progress===1)send('memorybox-opened');if(progress===0&&envelopeButton.getAttribute('aria-expanded')!=='true')send('memorybox-closed')},40);
