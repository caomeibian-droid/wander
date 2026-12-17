let previous=0;
const report=(force=false)=>{const height=Math.ceil(document.body.getBoundingClientRect().height)+2;if(force||height!==previous){previous=height;parent.postMessage({type:'collage-height',height},location.origin);}};
new ResizeObserver(()=>report()).observe(document.body);
window.addEventListener('resize',()=>report());
window.addEventListener('load',()=>report(true));
window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===parent&&event.data?.type==='collage-resize-request')report(true);});
document.fonts.ready.then(()=>report(true));report(true);
