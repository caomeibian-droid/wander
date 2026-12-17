import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/auth'
import { images } from '../../assets/images'
import { Avatar, PostDetail } from '../community/PostDetail'
import { categories, type CommunityPost, type PostSummary } from '../community/model'
import { community, mediaUrl } from '../community/service'
import { savedPostsService, type SavedPostChange, type SavedPosts } from './savedPosts'
import '../../pages/community.css'

export function TripSavedPosts({tripId,onLogin}:{tripId:number;onLogin:()=>void}){
 const viewer=useAuth(state=>state.user?.id??null)
 const [saved,setSaved]=useState<SavedPosts|null>(null),[error,setError]=useState(''),[reload,setReload]=useState(0)
 const [selection,setSelection]=useState<{summary:PostSummary;origin:DOMRect}|null>(null)
 const [post,setPost]=useState<CommunityPost|null>(null),[detailError,setDetailError]=useState('')
 const [removing,setRemoving]=useState<string|null>(null)
 const detailId=selection?.summary.id
 useEffect(()=>{
  const controller=new AbortController()
  savedPostsService.list(tripId,controller.signal).then(value=>{if(!controller.signal.aborted){setSaved(value);setError('')}})
   .catch(error=>{if(!controller.signal.aborted){setSaved(null);setError(error instanceof Error?error.message:'读取攻略失败。')}})
  return()=>controller.abort()
 },[tripId,reload,viewer])
 useEffect(()=>{
  setPost(null);setDetailError('')
  if(!detailId)return
  const controller=new AbortController()
  community.get(detailId,controller.signal).then(value=>{if(!controller.signal.aborted)setPost(value)})
   .catch(error=>{if(!controller.signal.aborted)setDetailError(error instanceof Error?error.message:'读取笔记失败。')})
  return()=>controller.abort()
 },[detailId,viewer])
 function requireLogin(){if(viewer)return true;onLogin();return false}
 function update(next:CommunityPost){
  setPost(current=>current?.id===next.id?next:current)
  setSaved(current=>current&&{...current,items:current.items.map(item=>item.post.id===next.id?{...item,post:next}:item)})
 }
 function linkChanged(change:SavedPostChange){if(change.tripId===tripId)setReload(value=>value+1)}
 async function remove(id:string){
  if(removing||!requireLogin())return
  setRemoving(id);setError('')
  try{
   await savedPostsService.set(tripId,id,false)
   setSaved(current=>current&&{...current,items:current.items.filter(item=>item.post.id!==id)})
  }catch(error){setError(error instanceof Error?error.message:'无法从旅行移除。')}
  finally{setRemoving(null)}
 }
 return <section className="book-guides" data-note-section="GUIDES">
  <h2>收藏攻略 <em>· Saved guides</em></h2>
  {error&&<p role="alert">{error} <button className="community-text-action" onClick={()=>setReload(value=>value+1)}>重试</button></p>}
  {!saved&&!error&&<p role="status">正在翻开收藏攻略…</p>}
  {saved&&!saved.items.length&&<p>还没有加入攻略。<Link to="/community">去 Community 看看 →</Link></p>}
  <ul className="trip-guide-list">{saved?.items.map(({post:item})=><li key={item.id}>
   <button className="trip-guide-card" type="button" aria-label={'查看攻略：'+item.title} onClick={event=>setSelection({summary:item,origin:event.currentTarget.getBoundingClientRect()})}>
    <img src={item.cover?mediaUrl(item.cover.url):images.trip} alt="" loading="lazy"/>
    <span className="trip-guide-caption"><strong>{item.title}</strong>
     <span>{categories.find(category=>category.value===item.category)?.label}{item.destination&&` · ${item.destination}`}</span>
     <span className="community-author"><Avatar author={item.author}/><span>{item.author.nickname}</span></span>
     <small>♡ {item.likeCount}　留言 {item.commentCount}</small>
    </span>
   </button>
   {saved.canManage&&<button type="button" className="community-text-action" disabled={removing!==null} onClick={()=>void remove(item.id)}>从旅行移除</button>}
  </li>)}</ul>
  {selection&&<PostDetail key={selection.summary.id} summary={selection.summary} origin={selection.origin} post={post}
   viewer={viewer} loadError={detailError} onClose={()=>setSelection(null)} onChange={update}
   requireLogin={requireLogin} onTripLinkChange={linkChanged}/>}
 </section>
}
