import { useEffect, useRef, type RefObject } from 'react'
import { images } from '../../assets/images'
import './memory-water.css'

export function MemoryWater({ introRef }: { introRef: RefObject<HTMLElement | null> }) {
  const layerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const stage = introRef.current, layer = layerRef.current
    if (!stage || !layer) return
    let disposed = false, stop: (() => void) | undefined
    const draw = (ctx: CanvasRenderingContext2D, width: number, height: number, image: HTMLImageElement, ink: boolean) => {
      if (ink) {
  const fontSize=Math.min(29,Math.max(16,width*.024));ctx.font=`italic ${fontSize}px Georgia, "Times New Roman", serif`;ctx.fillStyle='#536e86';ctx.textBaseline='alphabetic';
  const lines=width<600?['Somewhere between the journey','and the return,','lie the moments we keep forever.']:['Somewhere between the journey and the return,','lie the moments we keep forever.'];
  lines.forEach((line,i)=>ctx.fillText(line,width*.075,height*.62+i*fontSize*1.6,width*.71));

        return
      }
  ctx.fillStyle='#e9f0f6';ctx.fillRect(0,0,width,height);
  const drawHeight=height*.94,scale=Math.max(width/image.width,drawHeight/image.height);
  ctx.globalAlpha=.77;ctx.drawImage(image,(width-image.width*scale)*.52,drawHeight-image.height*scale,image.width*scale,image.height*scale);ctx.globalAlpha=1;
  const mist=ctx.createLinearGradient(0,0,0,height);mist.addColorStop(0,'rgba(235,241,248,.12)');mist.addColorStop(.38,'rgba(231,239,246,.22)');mist.addColorStop(.59,'rgba(228,239,247,.61)');mist.addColorStop(.83,'rgba(239,245,248,.90)');mist.addColorStop(1,'rgba(248,249,247,1)');ctx.fillStyle=mist;ctx.fillRect(0,0,width,height);
  // Fine quiet submerged lines give refraction something to bend, not ripple rings.
  ctx.lineWidth=.6;for(let i=0;i<12;i++){const y=height*(.43+i*.04);ctx.strokeStyle=`rgba(114,149,174,${.025+(i%3)*.008})`;ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(width*.3,y-7,width*.61,y+10,width,y-4);ctx.stroke();}

    }
    import('./memoryWaterEngine.js').then(({ mountMemoryWater }) => {
      if (disposed) return
      return mountMemoryWater(layer, layer, images.hero, draw).then(cleanup => { if (disposed) cleanup(); else stop = cleanup })
    }).catch(() => { layer.dataset.unavailable = 'true' })
    return () => { disposed = true; stop?.() }
  }, [introRef])
  return <div className="memory-water" ref={layerRef} aria-label="划过湖面，让旅行记忆浮现"><span className="memory-water__accessible">Somewhere between the journey and the return, lie the moments we keep forever.</span></div>
}
