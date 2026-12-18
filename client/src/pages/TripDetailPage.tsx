import { TripNotes } from '../features/trip-comments/TripNotes'
import { ApiError } from '../api/client'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { restoreTripCover, tripCover } from '../assets/images'
import { ChatGptConnection } from '../features/trip-mcp/ChatGptConnection'
import { TripForm } from '../components/TripForm'
import { TripsHeader } from '../components/trips/TripsHeader'
import { AuthModal } from '../components/home/AuthModal'
import { TicketIcon, JournalArtwork, DestinationStamp } from '../features/trip-plan/JournalArtwork'


import { PlanningPage } from '../features/trip-plan/PlanningPage'
import { TripMemoryAction } from '../features/trips/TripMemoryAction'
import { TripSavedPosts } from '../features/trips/TripSavedPosts'
import { planService, progressCopy, type Plan } from '../features/trip-plan/model'
import { tripService } from '../services/trips'
import type { Trip, TripInput } from '../types'
import './kooboo.css'
import './trip-book.css'


export function TripDetailPage(){
 const {id}=useParams()
 const candidate=(useLocation().state as {trip?:Trip}|null)?.trip
 return id?<TripDetail key={id} id={id} initial={String(candidate?.id)===id?candidate:undefined}/>:null
}

function TripDetail({id,initial}:{id:string;initial?:Trip}){
 const bookRef=useRef<HTMLDivElement>(null)
 const [notesMode,setNotesMode]=useState(false)
 const navigate=useNavigate()
 const [trip,setTrip]=useState<Trip|null>(initial??null),[plan,setPlan]=useState<Plan|null>(null)
 const [tab,setTab]=useState<'plan'|'guides'>('plan'),[error,setError]=useState('')
 const [progress,setProgress]=useState(initial?.preparationProgress??0),[planDirty,setPlanDirty]=useState(false),[progressDirty,setProgressDirty]=useState(false)
 const [planError,setPlanError]=useState(''),[reloading,setReloading]=useState(false),[planGeneration,setPlanGeneration]=useState(0)
 const [failedProgress,setFailedProgress]=useState(false)
 const [editBase,setEditBase]=useState<Trip|null>(null),[account,setAccount]=useState(false),[search,setSearch]=useState('')
 const editDialog=useRef<HTMLDialogElement>(null)
 const planQueue=useRef<Promise<void>>(Promise.resolve()),tripQueue=useRef<Promise<unknown>>(Promise.resolve())
 const planRevision=useRef(0),progressRevision=useRef(0),planVersion=useRef(0),mounted=useRef(true),conflict=useRef(false)
 type ProgressWrite={tripId:number;value:number;revision:number}
 const pendingProgress=useRef<ProgressWrite|null>(null),progressTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 useEffect(()=>{
  let active=true
  tripService.get(id).then(next=>{
   if(active){setTrip(next);if(!progressRevision.current)setProgress(next.preparationProgress)}
  }).catch(error=>{if(active){setTrip(null);setError(error instanceof Error?error.message:'加载失败')}})
  planService.get(id).then(saved=>{
   if(active){planVersion.current=saved.version;setPlan(saved.plan)}
  }).catch(error=>{if(active)setPlanError(error instanceof Error?error.message:'无法读取行程')})
  return()=>{active=false}
 },[id])
 useEffect(()=>{if(editBase)editDialog.current?.showModal();else editDialog.current?.close()},[editBase])
 useEffect(()=>{function warn(event:BeforeUnloadEvent){if(planDirty||progressDirty)event.preventDefault()}window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[planDirty,progressDirty])
 useEffect(()=>{
  mounted.current=true
  return()=>{
   mounted.current=false
   if(progressTimer.current)clearTimeout(progressTimer.current)
   const task=pendingProgress.current
   pendingProgress.current=null
   if(task)void tripQueue.current.catch(()=>undefined).then(()=>tripService.update(task.tripId,{preparationProgress:task.value})).catch(()=>undefined)
  }
 },[])
 function persistProgress(task:ProgressWrite){
  tripQueue.current=tripQueue.current.catch(()=>undefined).then(async()=>{
   const updated=await tripService.update(task.tripId,{preparationProgress:task.value})
   if(!mounted.current)return
   setTrip(updated)
   if(task.revision===progressRevision.current){
    setProgressDirty(false);setFailedProgress(false)
    setError(value=>value.startsWith('准备进度自动保存失败')?'':value)
   }
  }).catch(error=>{
   if(mounted.current&&task.revision===progressRevision.current){
    setFailedProgress(true)
    setError(`准备进度自动保存失败：${error instanceof Error?error.message:'请重试'}`)
   }
  })
 }
 function flushProgress(){
  if(progressTimer.current)clearTimeout(progressTimer.current)
  const task=pendingProgress.current
  pendingProgress.current=null
  if(task)persistProgress(task)
 }
 function changeProgress(value:number){
  if(!trip||!canEditTrip)return
  setProgress(value);setProgressDirty(true);setFailedProgress(false)
  pendingProgress.current={tripId:trip.id,value,revision:++progressRevision.current}
  if(progressTimer.current)clearTimeout(progressTimer.current)
  progressTimer.current=setTimeout(flushProgress,450)
 }
 function change(next:Plan){
  if(!trip||!canEditTrip||reloading)return
  setPlan(next);setPlanDirty(true)
  const revision=++planRevision.current, tripId=trip.id
  planQueue.current=planQueue.current.then(async()=>{
   if(conflict.current)return
   try{
    const saved=await planService.save(tripId,planVersion.current,next)
    planVersion.current=saved.version
    if(mounted.current&&revision===planRevision.current){
     setPlan(saved.plan);setPlanDirty(false);setPlanError('')
    }
   }catch(error){
    if(error instanceof ApiError&&error.status===409){
     conflict.current=true
     if(mounted.current)setPlanError('行程已被其他协作者更新。当前修改仍在这页，尚未保存。')
    }else if(mounted.current&&revision===planRevision.current){
     setPlanError(error instanceof Error?error.message:'行程自动保存失败，请重试。')
    }
   }
  })
 }
 async function reloadPlan(){
  if(reloading||(planDirty&&!window.confirm('重新加载会放弃此页尚未保存的行程修改，确定继续？')))return
  setReloading(true)
  try{
   await planQueue.current
   const saved=await planService.get(id)
   planVersion.current=saved.version
   conflict.current=false
   setPlan(saved.plan);setPlanGeneration(value=>value+1);setPlanDirty(false);setPlanError('')
  }catch(error){setPlanError(error instanceof Error?error.message:'无法重新加载行程。')}
  finally{setReloading(false)}
 }
 async function update(value:TripInput){
  if(!trip||!editBase)return
  flushProgress()
  const patch:Partial<TripInput>=Object.fromEntries(Object.entries(value)
   .filter(([field,next])=>field!=='preparationProgress'&&next!==editBase[field as keyof TripInput]))
  if(!Object.keys(patch).length){setEditBase(null);return}
  const operation=tripQueue.current.catch(()=>undefined).then(()=>tripService.update(trip.id,patch))
  tripQueue.current=operation
  const updated=await operation
  setTrip(updated);setEditBase(null)
  if(!pendingProgress.current&&!progressDirty)setProgress(updated.preparationProgress)
 }
 async function remove(){
  if(!trip||!window.confirm('确定删除这场旅行及其计划吗？'))return
  try{
   if(progressTimer.current)clearTimeout(progressTimer.current)
   pendingProgress.current=null
   await Promise.all([tripQueue.current.catch(()=>undefined),planQueue.current])
   await tripService.remove(trip.id)
   navigate('/trips')
  }catch(error){setError(error instanceof Error?error.message:'删除失败')}
 }

 if(!trip)return <section className="page-wrap"><Link to="/trips">← 返回我的旅行</Link><p role="status">{error||'正在翻开你的旅行手帐…'}</p></section>
 const canManageTrip=trip.myRole==='OWNER'
 const canEditTrip=canManageTrip||trip.myRole==='MEMBER'
 const days=Math.max(1,Math.round((Date.parse(trip.endDate)-Date.parse(trip.startDate))/86400000)+1)
 const today=new Date();const localToday=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate());const countdown=Math.ceil((Date.parse(trip.startDate)-localToday)/86400000)
 return <div className="kooboo-home trip-book"><AuthModal open={account} onClose={()=>setAccount(false)}/><div className="wb-canvas"><div className="wb-sheet"><TripsHeader search={search} onSearch={setSearch} onAccount={()=>setAccount(true)}/><div className="trip-book__toolbar"><Link to="/trips" title={trip.title}><span aria-hidden="true" className="trip-return-arrow"/>Trips / {trip.title}</Link><div>{trip.mode === "AI" && canManageTrip && <ChatGptConnection key={trip.id} trip={trip}/>}<button className="book-comment-entry" aria-pressed={notesMode} onClick={()=>setNotesMode(value=>!value)}>留言</button>{canEditTrip&&<button onClick={()=>setEditBase(trip)}>编辑旅行</button>}{canManageTrip&&trip.status==='COMPLETED'&&<TripMemoryAction tripId={trip.id}/>}{canManageTrip&&<button className="trip-delete-action" onClick={remove}>删除</button>}</div></div>{error&&<p className="error" role="alert">{error}{failedProgress&&<button className="book-autosave-retry" onClick={()=>changeProgress(progress)}>重试保存进度</button>}</p>}<div className={`open-book${notesMode?" is-commenting":""}`} ref={bookRef}><TripNotes key={trip.id} tripId={trip.id} rootRef={bookRef} mode={notesMode} onModeChange={setNotesMode} owner={canManageTrip && trip.mode !== "AI"} refreshAi={trip.mode === "AI"}/><section className="book-left" data-note-section="LEFT_PAGE"><JournalArtwork/><div className="book-photo" style={{viewTransitionName:`trip-photo-${trip.id}`}}><img onError={restoreTripCover} src={tripCover(trip.coverImageUrl)} alt={trip.destination}/><i aria-hidden="true"/></div><div className="book-destination"><DestinationStamp destination={trip.country || trip.destination} date={trip.startDate.slice(0,7)}/><h1>{trip.title}</h1><p>{trip.destination}{trip.country?` · ${trip.country}`:''}</p></div><div className="book-facts"><p><TicketIcon kind="calendar"/><span>{trip.startDate} — {trip.endDate}</span></p><div><span><TicketIcon kind="plane"/>{days}天 {Math.max(0,days-1)}晚</span><span><TicketIcon kind="wallet"/>预算 ¥{Number(trip.budget).toLocaleString('zh-CN')}</span></div></div><section className="book-countdown"><h2 data-note-target="COUNTDOWN:countdown">出发倒计时</h2><p>{trip.status==='COMPLETED'?'这段旅程已经完成 ♡':countdown>0?<>距离出发还有 <strong>{countdown}</strong> 天 ♡</>:countdown===0?'就是今天，出发吧 ♡':'出发日期已经到来 ♡'}</p><p className="book-progress-copy">✧ {progressCopy(progress)}</p><label className="book-progress" data-note-target="PROGRESS:preparation"><span style={{left:`calc(${progress}% + ${9-progress*.18}px)`}}>{progress}%</span><input type="range" min={0} max={100} value={progress} aria-label="自主准备进度" disabled={!canEditTrip} onChange={e=>changeProgress(Number(e.target.value))} onPointerUp={flushProgress} onKeyUp={flushProgress} onBlur={flushProgress}/></label><div className="book-progress-labels"><span>灵感</span><span>规划</span><span>准备</span><span>出发</span></div></section></section><section className="book-right"><div className="book-tabs" role="tablist" aria-label="旅行计划分区"><button role="tab" aria-selected={tab==='plan'} onClick={()=>setTab('plan')}>行程计划</button><button role="tab" aria-selected={tab==='guides'} onClick={()=>setTab('guides')}>收藏攻略</button></div><div className="book-right-content" role="tabpanel">{tab==='plan'?<>{plan&&planError&&<p className="error" role="alert">{planError}{conflict.current?<button className="book-autosave-retry" disabled={reloading} onClick={()=>void reloadPlan()}>重新加载最新行程</button>:<button className="book-autosave-retry" onClick={()=>change(plan)}>重试保存行程</button>}</p>}{plan?<PlanningPage key={planGeneration} plan={plan} onChange={change} readOnly={!canEditTrip||reloading}/>:planError?<button disabled={reloading} onClick={()=>void reloadPlan()}>重试加载行程</button>:<p role="status">正在读取行程…</p>}</>:<TripSavedPosts tripId={trip.id} onLogin={()=>setAccount(true)}/>}</div></section></div></div></div><dialog ref={editDialog} className="book-edit" aria-label="编辑旅行" onCancel={()=>setEditBase(null)} onClick={e=>{if(e.target===e.currentTarget)setEditBase(null)}}><h2>编辑旅行</h2>{editBase&&<TripForm initial={editBase} onSave={update} onCancel={()=>setEditBase(null)}/>}</dialog></div>
}
