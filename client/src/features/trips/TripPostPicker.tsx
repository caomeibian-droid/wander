import { useEffect, useState, useId } from 'react'
import { savedPostsService, type SavedPostChange, type TripOption } from './savedPosts'

export function TripPostPicker({postId,viewer,requireLogin,onChange}:{
 postId:string;viewer:number|null;requireLogin:()=>boolean;onChange?:(change:SavedPostChange)=>void
}){
 const panelId=useId()
 const [open,setOpen]=useState(false),[options,setOptions]=useState<TripOption[]>([])
 const [pending,setPending]=useState<number|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('')
 useEffect(()=>{
  if(!open||!viewer)return
  const controller=new AbortController()
  setLoading(true);setError('')
  savedPostsService.options(postId,controller.signal).then(items=>{if(!controller.signal.aborted)setOptions(items)})
   .catch(error=>{if(!controller.signal.aborted){setOptions([]);setError(error instanceof Error?error.message:'无法加载旅行。')}})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return()=>controller.abort()
 },[open,postId,viewer])
 async function toggle(option:TripOption){
  if(pending!==null||!requireLogin())return
  setPending(option.id);setError('')
  try{
   const result=await savedPostsService.set(option.id,postId,!option.added)
   setOptions(items=>items.map(item=>item.id===result.tripId?{...item,added:result.added}:item))
   onChange?.(result)
  }catch(error){setError(error instanceof Error?error.message:'保存失败，请重试。')}
  finally{setPending(null)}
 }
 return <div className="trip-post-picker">
  <button type="button" className="community-text-action" aria-expanded={open&&!!viewer} aria-controls={panelId}
   onClick={()=>{if(requireLogin())setOpen(value=>!value)}}>{viewer&&options.some(option=>option.added)?'✓ 已加入旅行':'＋ 加入旅行'}</button>
  {open&&viewer&&<section id={panelId} className="trip-post-options" aria-label="选择旅行">
   {loading&&<p role="status">正在读取旅行…</p>}
   {error&&<p role="alert">{error}</p>}
   {!loading&&!options.length&&!error&&<p>还没有可以加入的旅行。</p>}
   {!loading&&options.map(option=><label key={option.id}>
    <input type="checkbox" checked={option.added} disabled={pending!==null} onChange={()=>void toggle(option)}/>
    <span>{option.title} · {option.destination} · {option.startDate.slice(0,7).replace('-','.')}</span>
   </label>)}
  </section>}
 </div>
}
