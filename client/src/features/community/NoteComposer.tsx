import { useEffect, useRef, useState } from 'react'
import { emptyDraft, loadDraft, saveDraft, type NoteDraft, type NoteMedia } from './localNotes'
import { categories, type CommunityCategory, type CommunityPost } from './model'
import { loadAiDrafts, mediaUrl, savePost, type AiDraft } from './service'
import { IMAGE_LIMIT } from './images'
import { NoteMarkdown } from './NoteMarkdown'
import './note-composer.css'

function MediaPreview({ media }: { media: NoteMedia }) {
 const [url,setUrl]=useState('')
 useEffect(()=>{
  if(!('file' in media)){setUrl(mediaUrl(media.url));return}
  const url=URL.createObjectURL(media.file)
  setUrl(url)
  return()=>URL.revokeObjectURL(url)
 },[media])
 return url&&<img src={url} alt="待发布的旅行图片"/>
}

function fromAiDraft(draft: AiDraft): NoteDraft {
 const {title,body,destination,category,poll}=draft.document
 return {title,body,destination:destination??'',category,media:[],
  poll:poll?.options.map(({label})=>({label}))??null,pollTitle:poll?.title??'',aiDraftId:draft.id}
}

export function NoteComposer({open,owner,editing,onClose,onPublish}:{open:boolean;owner:string;editing:CommunityPost|null;onClose:()=>void;onPublish:(post:CommunityPost)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),picker=useRef<HTMLInputElement>(null),replacement=useRef<string|null>(null)
 const [value,setValue]=useState<NoteDraft>(emptyDraft),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false)
 const [error,setError]=useState(''),[status,setStatus]=useState(''),[preview,setPreview]=useState(false)
 const [aiDrafts,setAiDrafts]=useState<AiDraft[]>([]),[localDraft,setLocalDraft]=useState<NoteDraft|null>(null)
 const [draftChoice,setDraftChoice]=useState('')
 const frozen=!!editing?.poll?.voteCount
 useEffect(()=>{
  if(!open){dialog.current?.close();return}
  let active=true
  setValue(editing?{title:editing.title,body:editing.body,category:editing.category,destination:editing.destination||'',
   media:editing.media,poll:editing.poll?.options.map(({id,label})=>({id,label}))??null,pollTitle:editing.poll?.title||''}:emptyDraft())
  setDirty(false);setError('');setStatus('');setPreview(false);setLoading(!editing)
  setAiDrafts([]);setLocalDraft(null);setDraftChoice('')
  dialog.current?.showModal()
  const old=document.body.style.overflow
  document.body.style.overflow='hidden'
  if(!editing)Promise.allSettled([loadAiDrafts(),loadDraft(owner)]).then(([remote,local])=>{
   if(!active)return
   const drafts=remote.status==='fulfilled'?remote.value:[]
   const saved=local.status==='fulfilled'?local.value:null
   const savedDraft=saved?.draft
   const localValue=savedDraft && remote.status==='fulfilled' && savedDraft.aiDraftId &&
    !drafts.some(draft=>draft.id===savedDraft.aiDraftId)?{...savedDraft,aiDraftId:undefined}:savedDraft
   setAiDrafts(drafts);setLocalDraft(localValue??null)
   if(drafts.length){
    setValue(fromAiDraft(drafts[0]));setDraftChoice(drafts[0].id)
   }else if(localValue){
    setValue(localValue);setDraftChoice('local')
    setStatus(saved?.excluded?'已恢复草稿。旧视频不能发布，原草稿仍保存在本机，直到你重新保存或发布。':'已翻开保存的草稿。')
   }
   if(remote.status==='rejected' || local.status==='rejected')setError('部分草稿暂时无法读取，可以继续写笔记。')
   setLoading(false)
  })
  return()=>{active=false;document.body.style.overflow=old}
 },[open,owner,editing])
 useEffect(()=>{
  function leave(event:BeforeUnloadEvent){if(open&&dirty){event.preventDefault();event.returnValue=''}}
  window.addEventListener('beforeunload',leave)
  return()=>window.removeEventListener('beforeunload',leave)
 },[open,dirty])
 function selectDraft(choice:string){
  if(choice===draftChoice || (dirty&&!confirm('切换草稿会放弃未保存的修改，确定切换吗？')))return
  const ai=aiDrafts.find(draft=>draft.id===choice)
  setValue(ai?fromAiDraft(ai):choice==='local'&&localDraft?localDraft:emptyDraft())
  setDraftChoice(choice);setDirty(false);setStatus('');setError('');setPreview(false)
 }
 function update(change:Partial<NoteDraft>){setValue(current=>({...current,...change}));setDirty(true);setStatus('');setError('')}
 function close(){if(!busy&&(!dirty||confirm('有尚未保存的内容，确定放弃编辑吗？')))onClose()}
 function upload(files:File[]){
  const target=replacement.current
  replacement.current=null
  if(!files.length)return
  if(value.media.length-(target?1:0)+files.length>IMAGE_LIMIT){setError('每篇最多上传 3 张图片。');return}
  if(files.some(file=>!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)||file.size>25*1024*1024)){
   setError('请选择 25 MiB 以内的 JPG、PNG、WebP、GIF 或 AVIF 图片。');return
  }
  const added=files.map(file=>({id:crypto.randomUUID(),file}))
  update({media:target?value.media.flatMap(item=>item.id===target?added:[item]):[...value.media,...added]})
 }
 function choose(id:string|null=null){replacement.current=id;if(picker.current){picker.current.multiple=!id;picker.current.click()}}
 async function draft(){
  setBusy(true);setError('')
  try{await saveDraft(owner,value);setLocalDraft(value);setDirty(false);setStatus('草稿已保存，可以稍后继续。')}
  catch{setError('草稿保存失败，请保留当前内容并稍后重试。')}
  finally{setBusy(false)}
 }
 async function publish(){
  setError('')
  if(!value.title.trim()||!value.body.trim()){setError('请填写标题和正文。');return}
  const options=value.poll?.map(option=>({...option,label:option.label.trim()}))??null
  const poll=options?.some(option=>option.label)?options:null
  if(poll&&(poll.length<2||poll.some(option=>!option.label)||new Set(poll.map(option=>option.label)).size!==poll.length)){
   setError('投票需要 2–4 个完整且不重复的选项。');return
  }
  setBusy(true)
  try{
   const post=await savePost({...value,poll},editing??undefined)
   if(!editing&&localDraft&&(draftChoice==='local'||(value.aiDraftId&&localDraft.aiDraftId===value.aiDraftId)))
    await saveDraft(owner,null).catch(()=>undefined)
   setDirty(false);onPublish(post);onClose()
  }catch(error){setError(error instanceof Error?error.message:'保存失败，内容仍在，请稍后重试。')}
  finally{setBusy(false)}
 }
 return <dialog className="note-composer" ref={dialog} aria-labelledby="note-composer-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><form onSubmit={e=>{e.preventDefault();void publish()}}>
 <header><h2 id="note-composer-title">{editing?'编辑笔记':'发布笔记'} ♡</h2><button type="button" aria-label="关闭笔记弹窗" onClick={close} disabled={busy}>×</button></header>
  <fieldset disabled={busy||loading}>{!editing&&aiDrafts.length>0&&<label className="note-destination note-ai-drafts">
  {aiDrafts[0].aiName} 给你留了 {aiDrafts.length} 份草稿
  <select aria-label="选择笔记草稿" value={draftChoice} onChange={event=>selectDraft(event.target.value)}>
   {aiDrafts.map(draft=><option key={draft.id} value={draft.id}>{draft.document.title}</option>)}
   {localDraft&&<option value="local">本机保存的草稿</option>}
   <option value="">写一篇新笔记</option>
  </select>
 </label>}<div className="note-composer-grid"><aside className="note-composer-media"><button type="button" className="note-upload" onClick={()=>choose()} disabled={value.media.length>=IMAGE_LIMIT}><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="2"/><circle cx="12" cy="12" r="2"/><path d="m5 24 8-8 5 5 4-6 6 7"/></svg><span>＋ 上传图片</span><small>可选，最多 3 张图片</small></button>
 {value.media.length>0&&<div className="note-media-previews">{value.media.map(media=><div key={media.id}><MediaPreview media={media}/><div><button type="button" aria-label="重新选择该图片" onClick={()=>choose(media.id)}>重新选择</button><button type="button" aria-label="删除该图片" onClick={()=>update({media:value.media.filter(m=>m.id!==media.id)})}>删除</button></div></div>)}</div>}
 <label className="note-destination">♧ 目的地 <span>可选</span><input value={value.destination} maxLength={80} placeholder="添加目的地（如首尔 / 俄罗斯 / 北海道）" onChange={e=>update({destination:e.target.value})}/></label>
 <label className="note-destination">分类<select value={value.category} onChange={e=>update({category:e.target.value as CommunityCategory})}>{categories.filter(category=>category.value!=='COMPANION'||value.category==='COMPANION').map(category=><option key={category.value} value={category.value}>{category.label}</option>)}</select></label></aside>
 <div className="note-composer-writing"><label className="note-field-label" htmlFor="note-title">标题（必填）</label><input id="note-title" aria-label="笔记标题" required maxLength={100} value={value.title} onChange={e=>update({title:e.target.value})} placeholder="给这次旅行取个标题..."/>
 <div className="note-body-tools"><label htmlFor="note-body">正文（必填） · 支持 Markdown</label><button type="button" onClick={()=>setPreview(!preview)}>{preview?'继续编辑':'预览'}</button></div><div className="note-body">{preview?<NoteMarkdown text={value.body}/>:<textarea id="note-body" aria-label="笔记正文" required value={value.body} placeholder="写下你的旅行故事、攻略、感受..." onChange={e=>update({body:Array.from(e.target.value).slice(0,2000).join('')})}/>}<output>{Array.from(value.body).length} / 2000</output></div></div></div>
 <section className="note-poll"><div className="note-poll-heading"><h3>▥ 投票 <small>（可选）</small></h3>{value.poll===null?<button type="button" onClick={()=>update({poll:[{label:''},{label:''}]})}>＋ 添加投票</button>:!frozen&&<button type="button" onClick={()=>update({poll:null,pollTitle:''})}>移除投票</button>}</div>
 {value.poll!==null&&<div className="note-poll-options"><label className="note-poll-title">投票标题（可选）<input value={value.pollTitle} maxLength={100} placeholder="给投票起个标题…" onChange={e=>update({pollTitle:e.target.value})}/></label>
 {value.poll.map((option,index)=><div key={option.id??index}><span aria-hidden="true">○</span><input aria-label={`投票选项${index+1}`} maxLength={100} value={option.label} readOnly={frozen} placeholder={`选项${index+1}...`} onChange={e=>update({poll:value.poll!.map((v,i)=>i===index?{...v,label:e.target.value}:v)})}/>{!frozen&&<button type="button" aria-label={`删除投票选项${index+1}`} onClick={()=>update({poll:value.poll!.filter((_,i)=>i!==index)})}>×</button>}</div>)}
 {frozen?<small>已有选票，选项已锁定。</small>:<button type="button" disabled={value.poll.length>=4} onClick={()=>update({poll:[...value.poll!,{label:''}]})}>＋ 添加选项 <small>最多4项</small></button>}</div>}
 </section></fieldset>{error&&<p className="note-composer-error" role="alert">{error}</p>}{status&&<p className="note-composer-status" role="status">{status}</p>}
 <footer>{!editing&&<button type="button" className="note-save" disabled={busy||loading} onClick={()=>void draft()}>保存草稿</button>}<button type="submit" className="note-submit" disabled={busy||loading}>{busy?'正在保存…':editing?'保存修改':'发布 ♡'}</button></footer>
 <input ref={picker} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onChange={e=>{upload([...e.target.files||[]]);e.target.value=''}}/>
 </form></dialog>
}
