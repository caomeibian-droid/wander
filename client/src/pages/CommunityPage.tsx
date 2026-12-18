import { useSearchParams } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { TripsHeader } from '../components/trips/TripsHeader'
import { AuthModal } from '../components/home/AuthModal'
import { KoobooDecor } from '../components/home/KoobooDecor'
import { images } from '../assets/images'
import { categories, type CommunityCategory, type CommunityPost, type Page, type PostSummary } from '../features/community/model'
import { Avatar, PostDetail } from '../features/community/PostDetail'
import { NoteComposer } from '../features/community/NoteComposer'
import { community, mediaUrl } from '../features/community/service'
import { useAuth } from '../store/auth'
import './kooboo.css'
import './trips.css'
import './community.css'

const filters=[{value:'' as const,label:'全部'},...categories.filter(item=>item.value!=='COMPANION'),{value:'mine' as const,label:'我的'}]
const icons=['▧','▦','✎','♧','♙']
const errorText=(error:unknown)=>error instanceof Error?error.message:'社区暂时无法读取，请稍后重试。'

export function CommunityPage(){
 const user=useAuth(state=>state.user)
 const viewer=user?.id??null
 const [bookmarkOwner,setBookmarkOwner]=useState<number|null>(null)
 const [saved,setSaved]=useState<{owner:number;page:Page<PostSummary>}|null>(null)
 const viewingBookmarks=viewer!==null&&bookmarkOwner===viewer
 const [publishing,setPublishing]=useState(false),[editing,setEditing]=useState<CommunityPost|null>(null)
 const [category,setCategory]=useState<CommunityCategory|''|'mine'>(''),[search,setSearch]=useState(''),[account,setAccount]=useState(false)
 const [page,setPage]=useState(1),[feed,setFeed]=useState<Page<PostSummary>|null>(null),[reload,setReload]=useState(0)
 const [mineOwner,setMineOwner]=useState<number|null>(null)
 const visible=viewingBookmarks?(saved?.owner===viewer?saved.page:null):category==='mine'&&(viewer===null||viewer!==mineOwner)?null:feed
 const [loading,setLoading]=useState(true),[feedError,setFeedError]=useState(''),[notice,setNotice]=useState('')
 const [detail,setDetail]=useState<{summary:PostSummary;origin:DOMRect}|null>(null)
 const [post,setPost]=useState<CommunityPost|null>(null),[detailError,setDetailError]=useState('')
 const pendingLikes=useRef(new Set<string>())
 const [pending,setPending]=useState<string[]>([])
 useEffect(()=>{
  if(category==='mine'&&viewer===null&&!viewingBookmarks){setCategory('');setPage(1);return}
  const controller=new AbortController()
  setLoading(true);setFeedError('')
  const timer=window.setTimeout(()=>{
   const request=viewingBookmarks?community.bookmarks(page,controller.signal):category==='mine'?community.mine(search.trim(),page,controller.signal):community.list(category,search.trim(),page,controller.signal)
   request.then(result=>{
    if(controller.signal.aborted)return
    if(!result.items.length&&page>1&&result.total<=((page-1)*result.pageSize)){
     setPage(Math.max(1,Math.ceil(result.total/result.pageSize)));return
    }
    if(viewingBookmarks&&viewer!==null)setSaved({owner:viewer,page:result})
    else {setFeed(result);setMineOwner(category==='mine'?viewer:null)}
   }).catch(error=>{if(!controller.signal.aborted){if(viewingBookmarks)setSaved(null);else setFeed(null);setFeedError(errorText(error))}})
    .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  },!viewingBookmarks&&search?220:0)
  return()=>{controller.abort();window.clearTimeout(timer)}
 },[category,search,page,reload,viewer,user,viewingBookmarks])
 const [params,setParams]=useSearchParams()
 const notifiedPost=params.get('post')
 useEffect(()=>{
  if(!notifiedPost)return
  const controller=new AbortController()
  community.get(notifiedPost,controller.signal).then(summary=>{
   if(!controller.signal.aborted)setDetail({summary,origin:new DOMRect(innerWidth/2,innerHeight/2,1,1)})
  }).catch(error=>{if(!controller.signal.aborted)setNotice(errorText(error))}).finally(()=>{
   if(!controller.signal.aborted)setParams(current=>{const next=new URLSearchParams(current);next.delete('post');return next},{replace:true})
  })
  return()=>controller.abort()
 },[notifiedPost,setParams])
 const detailId=detail?.summary.id
 useEffect(()=>{
  setPost(null);setDetailError('')
  if(!detailId)return
  const controller=new AbortController()
  community.get(detailId,controller.signal).then(result=>{if(!controller.signal.aborted)setPost(result)})
   .catch(error=>{if(!controller.signal.aborted)setDetailError(errorText(error))})
  return()=>controller.abort()
 },[detailId,user])
 function searchFor(value:string){setBookmarkOwner(null);setSearch(value);setPage(1)}
 function showBookmarks(){
  if(!requireLogin()||viewer===null)return
  setSaved(null);setPage(1);setNotice('');setFeedError('');setLoading(true);setBookmarkOwner(viewer)
 }
 function showFeed(){setBookmarkOwner(null);setPage(1);setNotice('');setFeedError('')}
 function select(value:CommunityCategory|''|'mine'){if(value==='mine'&&!requireLogin())return;if(value!==category){setFeed(null);setLoading(true);}setCategory(value);setPage(1);setNotice('')}
 function requireLogin(){if(viewer)return true;setAccount(true);return false}
 function openPost(summary:PostSummary,card:HTMLElement){
  const origin=card.getBoundingClientRect()
  card.animate([{scale:1},{scale:1.025}],{duration:150})
  setDetail({summary,origin})
 }
 function update(postId:string,patch:Partial<PostSummary>){
  const patchItem=(item:PostSummary)=>item.id===postId?{...item,...patch}:item
  setFeed(current=>current&&{...current,items:current.items.map(patchItem)})
  setSaved(current=>{
   if(!current||current.owner!==viewer)return current
   const {page}=current
   const remove=patch.bookmarkedByMe===false&&page.items.some(item=>item.id===postId)
   return {...current,page:{...page,total:remove?Math.max(0,page.total-1):page.total,
    items:remove?page.items.filter(item=>item.id!==postId):page.items.map(patchItem)}}
  })
 }
 function updateDetail(next:CommunityPost){
  setPost(current=>current?.id===next.id?next:current)
  update(next.id,next)
  if(viewingBookmarks&&post?.bookmarkedByMe&&!next.bookmarkedByMe)setReload(value=>value+1)
 }
 async function like(item:PostSummary){
  if(!requireLogin()||pendingLikes.current.has(item.id))return
  pendingLikes.current.add(item.id);setPending(current=>[...current,item.id])
  try{
   const result=await community.like(item.id,!item.likedByMe)
   update(item.id,result)
   setPost(current=>current?.id===item.id?{...current,...result}:current)
  }catch(error){setNotice(errorText(error))}
  finally{pendingLikes.current.delete(item.id);setPending(current=>current.filter(id=>id!==item.id))}
 }
 function published(next:CommunityPost){
  if(editing){updateDetail(next);setNotice('笔记已更新。')}
  else{setPage(1);setCategory('');setSearch('');setNotice('笔记已发布。')}
  setReload(value=>value+1)
 }
 function deleted(){setDetail(null);setNotice('笔记已删除。');setReload(value=>value+1)}
 return <div className="kooboo-home trips-journal community-journal"><AuthModal open={account} onClose={()=>setAccount(false)}/><div className="wb-canvas"><div className="wb-sheet"><KoobooDecor/><TripsHeader active="community" search={search} onSearch={searchFor} searchLabel="搜索社区" onAccount={()=>setAccount(true)}/><div className="trips-journal__content">
 <section className="trips-journal__hero community-hero"><img src={images.hero} alt="冬日雪山与湖畔旅行风景"/><div className="trips-journal__hero-copy"><h1 className="trips-journal__title-paper">Community <span aria-hidden="true">♡</span></h1><p>旅行社区 · 分享攻略 · 遇见同路人</p></div></section>
 <div className="community-toolbar">{viewingBookmarks?<div className="community-bookmarks-heading"><h2>我的收藏</h2><button type="button" className="community-text-action" onClick={showFeed}>返回社区</button></div>:<nav className="community-categories" aria-label="社区分类">{filters.map((item,index)=><button key={item.value} type="button" aria-pressed={category===item.value} onClick={()=>select(item.value)}><span aria-hidden="true">{icons[index]}</span>{item.label}</button>)}</nav>}<div className="community-tools">{!viewingBookmarks&&<><label className="community-search"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="m12 12 5 5"/></svg><input type="search" aria-label="搜索笔记标题、目的地或关键词" placeholder="搜索笔记 / 目的地 / 旅行灵感" maxLength={80} value={search} onChange={e=>searchFor(e.target.value)}/></label><button type="button" className="community-text-action community-bookmarks-link" onClick={showBookmarks}>我的收藏</button><button type="button" className="community-publish" onClick={()=>{if(requireLogin()){setEditing(null);setPublishing(true)}}}>＋ 发布笔记</button></>}</div></div>
 {notice&&<div className="community-notice" role="status">{notice}<button type="button" aria-label="关闭提示" onClick={()=>setNotice('')}>×</button></div>}
 <section className="community-wall" aria-label={viewingBookmarks?'收藏的笔记':'社区笔记'} aria-busy={loading}>{feedError?<div className="community-empty"><p role="alert">{feedError}</p><button onClick={()=>setReload(value=>value+1)}>重新加载</button></div>:loading&&!visible?<div className="community-empty" role="status">{viewingBookmarks?'正在翻开我的收藏…':'正在翻开社区手账…'}</div>:visible?.items.length?<div className="community-masonry">{visible.items.map((item,index)=><article key={item.id} onClick={e=>{if(!(e.target instanceof Element)||e.target.closest('button'))return;openPost(item,e.currentTarget)}} className={`community-post${index%3===0?' has-tape':''}`} style={{'--post-turn':`${[-.6,.5,-.35,.7][index%4]}deg`} as React.CSSProperties}>
 <button type="button" className="community-post-main" onClick={e=>openPost(item,e.currentTarget.closest('article')!)} aria-label={'查看笔记：'+item.title} title={'留言 '+item.commentCount}>
 <div className="community-post-image" style={{aspectRatio:item.cover?`${item.cover.width} / ${item.cover.height}`:'1.5'}}><img src={item.cover?mediaUrl(item.cover.url):images.trip} alt={item.cover?item.title:'默认旅行封面'} loading="lazy"/></div><h2>{item.title}</h2></button>
 <footer className="community-post-meta"><span className="community-author"><Avatar key={item.author.avatarUrl??item.author.id} author={item.author}/><span>{item.author.nickname}</span></span><button className={`community-like${item.likedByMe?' is-liked':''}`} type="button" disabled={pending.includes(item.id)} aria-pressed={item.likedByMe} aria-label={`${item.likedByMe?'取消点赞':'点赞'}：${item.title}`} onClick={()=>void like(item)}><span key={item.likedByMe?'liked':'unliked'} aria-hidden="true">{item.likedByMe?'♥':'♡'}</span>{item.likeCount}</button></footer>
 </article>)}</div>:viewingBookmarks?<div className="community-empty"><p>还没有收藏的旅行灵感。</p><button onClick={showFeed}>去 Community 看看</button></div>:<div className="community-empty"><span>{search||category?'Nothing here, yet.':'A fresh page ♡'}</span><p>{category==='mine'&&!search?'你还没有发布过笔记。':search||category?'还没有找到这张旅行纸片，换个关键词或分类试试吧。':'社区手账还是空白，等你贴上第一段旅行回忆。'}</p>{(search||category)&&<button onClick={()=>{select('');searchFor('')}}>看看全部笔记</button>}</div>}
 {visible&&visible.total>visible.pageSize&&<nav className="community-pagination" aria-label="社区分页"><button className="community-text-action" disabled={loading||page<=1} onClick={()=>setPage(page-1)}>上一页</button><span>{page} / {Math.ceil(visible.total/visible.pageSize)}</span><button className="community-text-action" disabled={loading||page*visible.pageSize>=visible.total} onClick={()=>setPage(page+1)}>下一页</button></nav>}</section>
 <p className="community-footnote">Community <span>把沿途的风景，贴进我们共同的旅行手账。</span></p></div></div></div>
 {detail&&<PostDetail key={detail.summary.id} summary={detail.summary} origin={detail.origin} post={post} loadError={detailError} viewer={viewer} requireLogin={requireLogin} onClose={()=>setDetail(null)} onChange={updateDetail} onEdit={next=>{setEditing(next);setPublishing(true)}} onDelete={deleted}/>}
 <NoteComposer open={publishing&&!!viewer} owner={String(viewer??'guest')} editing={editing} onClose={()=>{setPublishing(false);setEditing(null)}} onPublish={published}/></div>
}
