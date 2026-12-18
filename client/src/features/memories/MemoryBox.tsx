import { useCallback, useEffect, useRef, useState } from 'react'
import './memory-box.css'
import { useAuth } from '../../store/auth'
import { memoryContent, type SavedKeepsakes } from './contentService'
type Phase = 'closed' | 'opening' | 'open' | 'closing'
const starterKeepsakes = [
 '下雪的时候买到了一杯特别难喝的咖啡。',
 '酒店镜子会半夜唱歌。',
 '下次来一定要…',
]
const emptyKeepsakes: string[] = []
const developerExamples = new Set([
 '下雪的时候买到了一杯特别难喝的咖啡。',
 '在地铁坐反了两站。',
 '酒店窗户凌晨四点还是亮的。',
 '那天拍到了最喜欢的一张照片。',
])
function legacyKeepsakes(key: string): string[] {
 try {
  const read = (entry: string): unknown[] => {
   const value: unknown = JSON.parse(localStorage.getItem(entry) || '[]')
   return Array.isArray(value) ? value : []
  }
  const stored = read(key)
  const hasExampleHistory = key.endsWith(':43d576ff-ca20-4d9c-b031-aa094a5864f6')
   || localStorage.getItem(`${key}:example-reset-20261216`) === 'done'
  const filter = (items: unknown[]) => items.filter((item): item is string =>
   typeof item === 'string' && item.trim().length > 0 && Array.from(item.trim()).length <= 160
   && (!hasExampleHistory || !developerExamples.has(item.trim()))).slice(0, 5)
  const items = filter(stored)
  if (!hasExampleHistory || items.length || !stored.length || !stored.every(item => typeof item === 'string' && developerExamples.has(item.trim()))) return items
  return filter(read(`${key}:before-example-reset`))
 } catch { return [] }
}

export function MemoryBox({memoryId}:{memoryId:string}) {
 const userId=useAuth(state=>state.user?.id)
 const storageKey=`wander-memory-box:${userId}:${memoryId}`
 const [saved,setSaved]=useState<SavedKeepsakes|null>(null),[busy,setBusy]=useState(false)
 const showingExamples=saved?.etag==='"0"'&&!saved.items.length
 const items=showingExamples?starterKeepsakes:saved?.items??emptyKeepsakes
 const lifetime=useRef<AbortController|null>(null),pending=useRef(false),importAsked=useRef(false)
 const [selected,setSelected]=useState<number|null>(null),[editingIndex,setEditingIndex]=useState<number|null>(null)
 const [composing,setComposing]=useState(false),[draft,setDraft]=useState(''),[saveError,setSaveError]=useState('')
 const persist=useCallback(async (next:string[], current:SavedKeepsakes) => {
  const controller=lifetime.current
  if(!controller||pending.current)return
  pending.current=true
  setBusy(true)
  setSaveError('')
  try{
   const result=await memoryContent.saveKeepsakes(memoryId,next,current.etag,controller.signal)
   if(controller.signal.aborted)return
   setSaved(result);setDraft('');setComposing(false);setEditingIndex(null);setSelected(null)
  }catch(error){if(!controller.signal.aborted)setSaveError(error instanceof Error?error.message:'保存失败，请保留文字后重试。')}
  finally{pending.current=false;if(!controller.signal.aborted)setBusy(false)}
 },[memoryId])
 function add(){
  const text=draft.trim()
  if(!saved||!text||(editingIndex===null&&items.length>=5))return
  void persist(editingIndex===null?[...items,text]:items.map((item,index)=>index===editingIndex?text:item),saved)
 }
 function editItem(index:number){setSelected(index);setEditingIndex(index);setDraft(items[index]);setSaveError('');setComposing(true)}
 function deleteItem(index:number){if(saved)void persist(items.filter((_,i)=>i!==index),saved)}
 const root=useRef<HTMLDivElement>(null), frame=useRef<HTMLIFrameElement>(null)
 const [phase,setPhase]=useState<Phase>('closed'),[shown,setShown]=useState(false)
 const phaseRef=useRef<Phase>('closed'),timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 useEffect(()=>{
  const controller=new AbortController()
  lifetime.current=controller
  return()=>{controller.abort();lifetime.current=null}
 },[])
 useEffect(()=>{
  if(phase!=='open'||!userId)return
  const controller=new AbortController()
  setBusy(true)
  setSaveError('')
  memoryContent.keepsakes(memoryId,{signal:controller.signal}).then(result=>{
   if(controller.signal.aborted)return
   setSaved(result)
   setBusy(false)
   if(!importAsked.current&&result.etag==='"0"'&&!result.items.length){
    importAsked.current=true
    const legacy=legacyKeepsakes(storageKey)
    if(legacy.length&&confirm('发现本机保存的小事。是否导入到这条回忆？'))void persist(legacy,result)
   }
  }).catch(error=>{
   if(controller.signal.aborted)return
   setSaved(null)
   setBusy(false)
   setSaveError(error instanceof Error?error.message:'读取失败，请重新打开信封。')
  })
  return()=>controller.abort()
 },[phase,memoryId,storageKey,userId,persist])
 function change(next:Phase){phaseRef.current=next;setPhase(next)}
 function close(){if(pending.current||phaseRef.current==='closed'||phaseRef.current==='closing')return;setShown(false);setComposing(false);setSelected(null);setEditingIndex(null);change('closing');timer.current=setTimeout(()=>{frame.current?.contentWindow?.postMessage({type:'memorybox-close'},location.origin)},1000)}
 useEffect(()=>{
  const element=root.current, parent=element?.parentElement
  if(!element||!parent)return
  const measure=()=>{const width=element.clientWidth,height=element.clientHeight;element.querySelectorAll<HTMLElement>('.memory-box-paper').forEach(p=>{p.style.setProperty('--start-x',`${width*.87-p.offsetLeft-p.offsetWidth/2}px`);p.style.setProperty('--start-y',`${height*.93-p.offsetTop-p.offsetHeight/2}px`)})}
  const observer=new ResizeObserver(measure);observer.observe(element);measure()
  function receive(event:MessageEvent){
   if(event.origin!==location.origin)return
   if(event.source===frame.current?.contentWindow){
    if(event.data?.type==='memorybox-opening'){if(timer.current)clearTimeout(timer.current);change('opening')}
    if(event.data?.type==='memorybox-opened'&&phaseRef.current==='opening'){change('open');setShown(true)}
    if(event.data?.type==='memorybox-close-request')close()
    if(event.data?.type==='memorybox-closed'&&phaseRef.current==='closing'){change('closed');setShown(false)}
   }else if(event.source===parent?.querySelector<HTMLIFrameElement>('.memory-collage-frame')?.contentWindow&&event.data?.type==='collage-state'&&event.data.editing&&phaseRef.current!=='closed'){if(timer.current)clearTimeout(timer.current);setShown(false);change('closed');frame.current?.contentWindow?.postMessage({type:'memorybox-close'},location.origin)}
  }
  function key(event:KeyboardEvent){if(event.key==='Escape')close()}
  window.addEventListener('message',receive);window.addEventListener('keydown',key)
  return()=>{observer.disconnect();window.removeEventListener('message',receive);window.removeEventListener('keydown',key);if(timer.current)clearTimeout(timer.current);parent.classList.remove('is-memory-box-active')}
 },[])
 useEffect(()=>{root.current?.parentElement?.classList.toggle('is-memory-box-active',phase!=='closed')},[phase])
 useEffect(()=>{const element=root.current;if(!element)return;const width=element.clientWidth,height=element.clientHeight;element.querySelectorAll<HTMLElement>('.memory-box-paper').forEach(p=>{p.style.setProperty('--start-x',`${width*.87-p.offsetLeft-p.offsetWidth/2}px`);p.style.setProperty('--start-y',`${height*.93-p.offsetTop-p.offsetHeight/2}px`)})},[items])
 return <div ref={root} className={`memory-box memory-box--${phase}`}>
  {phase!=='closed'&&<div className="memory-box-blank" onClick={close} aria-hidden="true" />}
  <section className={`memory-box-scraps${shown?' is-shown':''}`} aria-label="收藏的小事" aria-hidden={!shown}>
   {items.map((text,index)=><div key={index} className={`memory-box-paper memory-box-paper--${index}${selected===index&&phase==='open'?' is-selected':''}`} tabIndex={shown?0:-1} role="group" aria-label={`收藏的小事：${text}`} onClick={()=>{if(phase==='open')setSelected(index)}} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setSelected(index)}}} style={{transitionDelay:`${shown?index*110:(items.length-1-index)*90}ms`}}><span aria-hidden="true">♡</span>{showingExamples?'例：':''}{text}{selected===index&&phase==='open'&&<div className="memory-box-paper-tools"><button type="button" disabled={busy||!saved} onClick={event=>{event.stopPropagation();editItem(index)}}>编辑</button><button type="button" disabled={busy||!saved} onClick={event=>{event.stopPropagation();deleteItem(index)}}>删除</button></div>}</div>)}
  </section>
  {phase==='open'&&saved&&items.length>0&&<p className="memory-box-edit-hint">点击便签可编辑</p>}
  {phase==='open'&&<div className="memory-box-actions"><button onClick={()=>{setSaveError('');setEditingIndex(null);setDraft('');setSelected(null);setComposing(true)}} disabled={busy||!saved||items.length>=5||composing}>＋ 留下一件小事</button><small>{items.length}/5</small></div>}
  {phase==='open'&&composing&&<form className="memory-box-compose" onSubmit={event=>{event.preventDefault();add()}}><textarea autoFocus readOnly={busy} aria-label="收藏的小事，最多160字" placeholder="记下一件想珍藏的小事…" value={draft} onChange={event=>setDraft(Array.from(event.target.value).slice(0,160).join(''))} /><button type="submit" disabled={busy||!saved||!draft.trim()||(editingIndex===null&&items.length>=5)}>{editingIndex===null?'收进信封':'保存修改'}</button><button type="button" disabled={busy} onClick={()=>{setComposing(false);setEditingIndex(null);setSaveError('')}}>取消</button>{saveError&&<p role="alert">{saveError}</p>}</form>}
  {!composing&&saveError&&<p className="memory-box-save-error" role="alert">{saveError}</p>}
  <iframe ref={frame} className="memory-detail-envelope" title="Memory Box 收藏的小事，点击打开或收起" src="/memory-envelope/index.html" />
 </div>
}
