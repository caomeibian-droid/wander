import { useState, type FormEvent, type ChangeEvent } from 'react'
import { restoreTripCover, tripCover } from '../assets/images'
import type { Trip, TripInput, TripStatus } from '../types'

export function TripForm({ initial, onSave, onCancel }: { initial?: Trip; onSave: (value: TripInput) => Promise<void>; onCancel: () => void }) {
  const [mode,setMode]=useState<Trip['mode']>('FRIEND')
  const [destination,setDestination]=useState(initial?.destination || '')
  const [country,setCountry]=useState(initial?.country || '')
  const [month,setMonth]=useState(initial?.startDate.slice(0,7) || '')
  const [days,setDays]=useState(initial ? Math.round((Date.parse(initial.endDate)-Date.parse(initial.startDate))/86400000)+1 : 7)
  const [budget,setBudget]=useState<number | ''>(initial?.budget ?? '')
  const [rating,setRating]=useState((initial?.expectationRating ?? 4)*20)
  const [status,setStatus]=useState<TripStatus>(initial?.status ?? 'WISHLIST')
  const [note,setNote]=useState(initial?.title || '')
  const [cover,setCover]=useState<string | null>(initial?.coverImageUrl ?? null)
  const [error,setError]=useState('');const [busy,setBusy]=useState(false)
  const [reading,setReading]=useState(false)
  async function choose(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1024*1024){
      setError('请选择 1MB 以内的 JPG、PNG 或 WebP 图片。')
      return
    }
    setReading(true)
    setError('')
    try{
      const source=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject()
        reader.onerror=reject
        reader.readAsDataURL(file)
      })
      const image=new Image()
      image.src=source
      await image.decode()
      setCover(source)
    }catch{setError('无法读取这张图片，请重新选择。')}
    finally{setReading(false)}
  }
  async function submit(event:FormEvent){event.preventDefault();if(reading||busy)return;setBusy(true);setError('');const startDate=initial && initial.startDate.startsWith(month)?initial.startDate:`${month}-01`;const end=new Date(`${startDate}T00:00:00Z`);end.setUTCDate(end.getUTCDate()+days-1);try{await onSave({...(initial ? {} : { mode }),destination:destination.trim(),country:country.trim()||null,title:note.trim()||destination.trim(),startDate,endDate:end.toISOString().slice(0,10),budget:Number(budget),status,expectationRating:rating/20,preparationProgress:initial?.preparationProgress??0,notes:initial?.notes??null,coverImageUrl:cover})}catch(error){setError(error instanceof Error?error.message:'保存失败')}finally{setBusy(false)}}
  return <form className="trip-form" onSubmit={submit}>{!initial && <label>和谁一起旅行<select value={mode} onChange={event => setMode(event.target.value as Trip['mode'])}><option value="FRIEND">和朋友一起</option><option value="AI">和小机一起</option></select></label>}<label>目的地名称 *<input required maxLength={200} value={destination} onChange={e=>setDestination(e.target.value)} placeholder="例如：摩尔曼斯克"/></label><div className="form-grid"><label>国家 / 地区<input maxLength={100} value={country} onChange={e=>setCountry(e.target.value)} placeholder="例如：俄罗斯"/></label><label>预计旅行日期<input required type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label><label>预计天数<input required type="number" min={1} max={365} value={days} onChange={e=>setDays(Number(e.target.value))} placeholder="例如：7"/></label><label>预算（元）<input required type="number" min={0} step="0.01" value={budget} onChange={e=>setBudget(e.target.value===''?'':Number(e.target.value))} placeholder="例如：8000"/></label></div><label>期待值 <span className="trip-form__rating">{rating}%</span><input aria-label="期待值" type="range" min={20} max={100} step={20} value={rating} onChange={e=>setRating(Number(e.target.value))}/></label><div className="form-grid"><label>旅行状态<select value={status} onChange={e=>setStatus(e.target.value as TripStatus)}><option value="WISHLIST">梦想清单</option><option value="PLANNING">计划中</option><option value="COMPLETED">已完成</option></select></label><label>一句旅行期待<input value={note} maxLength={200} onChange={e=>setNote(e.target.value)} placeholder="例如：追逐极光的北极之旅"/></label></div><label>旅行封面（可选）</label><div className="trip-form__cover"><img onError={restoreTripCover} src={tripCover(cover)} alt="旅行封面预览"/><div><label className="button ghost">选择图片<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} disabled={reading||busy} hidden/></label><button className="button ghost" type="button" disabled={reading||busy} onClick={()=>setCover(null)}>移除封面</button><p>不上传也可以：会使用统一的旅行封面占位图。支持 1MB 以内图片。</p></div></div>{error&&<p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button ghost" onClick={onCancel}>取消</button><button className="button primary" disabled={busy||reading}>{reading?'正在读取图片…':busy?'保存中…':'保存旅行'}</button></div></form>
}
