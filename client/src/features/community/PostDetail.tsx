import { useEffect, useRef, useState } from 'react'
import type { Author, Comment, CommunityPost, PostSummary } from './model'
import { community, mediaUrl } from './service'
import { avatarSource } from '../../services/profile'
import { NoteMarkdown } from './NoteMarkdown'
import { TripPostPicker } from '../trips/TripPostPicker'
import type { SavedPostChange } from '../trips/savedPosts'
import './post-detail.css'

export function Avatar({author}:{author:Author}){
 const [failed,setFailed]=useState(false)
 return <span className="community-avatar" aria-hidden="true">{author.avatarUrl&&!failed?
  <img src={avatarSource(author.avatarUrl) ?? undefined} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:Array.from(author.nickname)[0]}</span>
}

const date=(value:string)=>new Date(value).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const errorMessage=(error:unknown)=>error instanceof Error?error.message:'操作失败，请稍后重试。'

export function PostDetail({summary,origin,post,loadError,onClose,onChange,onEdit,onDelete,requireLogin,viewer,onTripLinkChange}:{
 summary:PostSummary;origin:DOMRect;post:CommunityPost|null;loadError:string;viewer:number|null
 onClose:()=>void;onChange:(next:CommunityPost)=>void;onEdit?:(post:CommunityPost)=>void;onDelete?:()=>void;requireLogin:()=>boolean;onTripLinkChange?:(change:SavedPostChange)=>void
}){
 const dialog=useRef<HTMLDialogElement>(null),paper=useRef<HTMLDivElement>(null),animation=useRef<Animation|null>(null),closing=useRef(false)
 const [page,setPage]=useState(0),[choice,setChoice]=useState<string|null>(null),[message,setMessage]=useState('')
 const [comments,setComments]=useState<Comment[]>([]),[commentPage,setCommentPage]=useState(0),[total,setTotal]=useState(0)
 const [error,setError]=useState(''),[commentError,setCommentError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false)
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:350
 const current=post??summary
 const poll=post?.poll,media=post?.media??[]
 const selectedMedia=media[Math.min(page,media.length-1)]
 const id=summary.id
 function folded(){const b=paper.current!.getBoundingClientRect();return 'translate('+(origin.left+origin.width/2-b.left-b.width/2)+'px,'+(origin.top+origin.height/2-b.top-b.height/2)+'px) scale('+Math.max(.08,origin.width/b.width)+','+Math.max(.08,origin.height/b.height)+')'}
 useEffect(()=>{const d=dialog.current!,panel=paper.current!,root=document.documentElement,overflow=root.style.overflow,gutter=root.style.scrollbarGutter,focus=document.activeElement as HTMLElement|null,x=scrollX,y=scrollY
 root.style.scrollbarGutter='stable';root.style.overflow='hidden';d.showModal()
 animation.current=panel.animate([{transform:folded(),opacity:.2},{transform:'none',opacity:1}],{duration,easing:'ease-out'})
 const frame=requestAnimationFrame(()=>d.classList.add('is-visible'))
 return()=>{cancelAnimationFrame(frame);animation.current?.cancel();d.close();root.style.overflow=overflow;root.style.scrollbarGutter=gutter;focus?.focus({preventScroll:true});scrollTo(x,y)}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 useEffect(()=>{
  const controller=new AbortController()
  setComments([]);setCommentPage(0);setTotal(0);setLoading(true);setCommentError('')
  community.comments(id,1,controller.signal).then(result=>{
   if(controller.signal.aborted)return
   setComments(result.items);setCommentPage(1);setTotal(result.total)
  }).catch(error=>{if(!controller.signal.aborted)setCommentError(errorMessage(error))})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return()=>controller.abort()
 },[id,viewer])
 async function more(){
  if(loading||busy)return
  setLoading(true);setCommentError('')
  try{
   const result=await community.comments(id,commentPage+1)
   setComments(previous=>[...previous,...result.items.filter(item=>!previous.some(old=>old.id===item.id))])
   setCommentPage(result.page);setTotal(result.total)
  }catch(error){setCommentError(errorMessage(error))}
  finally{setLoading(false)}
 }
 function close(){if(closing.current)return;closing.current=true;animation.current?.cancel();dialog.current?.classList.remove('is-visible');animation.current=paper.current!.animate([{transform:'none',opacity:1},{transform:folded(),opacity:.15}],{duration,easing:'ease-in',fill:'forwards'});void animation.current.finished.then(onClose,()=>{})}
 async function act(action:()=>Promise<void>){
  if(busy||loading||!requireLogin())return
  setBusy(true);setError('')
  try{await action()}catch(error){setError(errorMessage(error))}
  finally{setBusy(false)}
 }
 async function addComment(){
  if(!message.trim())return
  await act(async()=>{
   const result=await community.comment(id,message)
   if(comments.length===total)setComments(items=>[...items,result.comment])
   setTotal(result.commentCount)
   if(post)onChange({...post,commentCount:result.commentCount})
   setMessage('')
  })
 }
 return <dialog ref={dialog} className="community-detail" aria-labelledby="post-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div className="post-detail-paper" ref={paper}>
 <button className="post-detail-close" aria-label="关闭帖子详情" onClick={close}>×</button>
 <section className="post-detail-content"><header><h2 id="post-title">{current.title}</h2><div className="post-detail-byline"><Avatar author={current.author}/>{current.author.nickname}<time>{date(current.createdAt)}</time></div></header>
 {current.destination&&<p className="post-detail-destination">♧ {current.destination}</p>}
 {selectedMedia&&<div className="post-detail-gallery"><img key={selectedMedia.id} src={mediaUrl(selectedMedia.url)} alt="旅行照片"/>
 {media.length>1&&<nav aria-label="切换照片"><button aria-label="上一张" onClick={()=>setPage((page+media.length-1)%media.length)}>‹</button><small>{Math.min(page+1,media.length)} / {media.length}</small><button aria-label="下一张" onClick={()=>setPage((page+1)%media.length)}>›</button></nav>}</div>}
 {!post&&<p role={loadError?'alert':'status'}>{loadError||'正在翻开这篇笔记…'}</p>}
 {post&&<div className="post-detail-text"><NoteMarkdown text={post.body}/></div>}
 {poll&&<form className="post-detail-poll" onSubmit={e=>{e.preventDefault();if(choice&&post)void act(async()=>{onChange({...post,poll:await community.vote(id,choice)});setChoice(null)})}}><h3>▥ {poll.title||'你更想去哪一个？'}</h3>
 {poll.options.map(option=><label key={option.id} className={poll.myOptionId===option.id?'voted':''}><input type="radio" name="post-vote" checked={(choice??poll.myOptionId)===option.id} onChange={()=>setChoice(option.id)}/><span>{option.label}</span>{poll.voteCount>0&&<small>{Math.round(option.voteCount/poll.voteCount*100)}%</small>}</label>)}
 <button disabled={busy||!choice||choice===poll.myOptionId}>{poll.myOptionId?'改投':'提交投票'}</button>
 {poll.myOptionId&&post&&<button type="button" disabled={busy} onClick={()=>void act(async()=>{onChange({...post,poll:await community.withdraw(id)});setChoice(null)})}>撤回投票</button>} <small>{poll.voteCount} 人参与</small></form>}
 {post&&<div className="post-detail-actions"><button disabled={busy} aria-pressed={post.likedByMe} onClick={()=>void act(async()=>onChange({...post,...await community.like(id,!post.likedByMe)}))}>{post.likedByMe?'♥':'♡'} 喜欢 {post.likeCount}</button>
 <button disabled={busy} aria-pressed={post.bookmarkedByMe} aria-label={post.bookmarkedByMe?'取消收藏':'收藏'} onClick={()=>void act(async()=>onChange({...post,...await community.bookmark(id,!post.bookmarkedByMe)}))}>{post.bookmarkedByMe?'已收藏':'收藏'}</button>
 {post.canEdit&&onEdit&&onDelete&&<><button disabled={busy} onClick={()=>onEdit(post)}>编辑笔记</button><button disabled={busy} onClick={()=>{if(confirm('删除这篇笔记及其留言和投票？'))void act(async()=>{await community.delete(id);onDelete()})}}>删除笔记</button></>}</div>}
 <TripPostPicker postId={id} viewer={viewer} requireLogin={requireLogin} onChange={onTripLinkChange}/>
 {error&&<p className="community-notice" role="alert">{error}</p>}</section>
 <section className="post-detail-comments"><h3>留言（{commentPage?total:current.commentCount}）</h3><div className="post-detail-comment-list" aria-live="polite">{comments.map(c=><article key={c.id}><div><Avatar author={c.author}/><strong>{c.author.nickname}</strong><time>{date(c.createdAt)}</time></div><p>{c.body}</p><div className="post-detail-comment-actions">{c.canDelete&&<button className="community-text-action" disabled={busy||loading} onClick={()=>{if(confirm('删除这条留言？'))void act(async()=>{const result=await community.deleteComment(id,c.id);const updated=await community.comments(id,1);setComments(updated.items);setCommentPage(1);setTotal(updated.total);if(post)onChange({...post,commentCount:result.commentCount})})}}>删除留言</button>}<button aria-label={c.likedByMe?'取消留言点赞':'点赞留言'} aria-pressed={c.likedByMe} disabled={busy||loading} onClick={()=>void act(async()=>{const like=await community.likeComment(id,c.id,!c.likedByMe);setComments(items=>items.map(item=>item.id===c.id?{...item,...like}:item))})}>{c.likedByMe?'♥':'♡'} {c.likeCount}</button></div></article>)}
 {loading&&<p>正在读取留言…</p>}{!loading&&!comments.length&&!commentError&&<p>还没有留言，写下第一句吧 ♡</p>}
 {commentError&&<p role="alert">{commentError}</p>}{(comments.length<total||commentError)&&<button className="community-text-action" disabled={loading||busy} onClick={()=>void more()}>{commentError?'重试读取':'更多留言'}</button>}</div>
 <form onSubmit={e=>{e.preventDefault();void addComment()}}><textarea aria-label="留言内容" placeholder="写下你的想法… ♡" value={message} maxLength={500} readOnly={busy||!viewer} onClick={()=>{if(!viewer)requireLogin()}} onChange={e=>setMessage(e.target.value)}/><button type={viewer?'submit':'button'} onClick={()=>{if(!viewer)requireLogin()}} disabled={busy||loading||!!viewer&&!message.trim()}>发送 ♡</button></form></section>
 </div></dialog>
}
