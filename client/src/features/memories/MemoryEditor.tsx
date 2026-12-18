import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { compressImage } from '../community/images'
import { MemoryImage } from './MemoryImage'
import type { MemoryInput, TravelMemory } from './model'

function PhotoField({ label, value, onChange, onReading }: { label: string; value: string | null; onChange: (value: string | null) => void; onReading: (reading: boolean) => void }) {
  const [error, setError] = useState(''), [reading, setReading] = useState(false)
  const operation = useRef<AbortController | null>(null)
  useEffect(() => () => operation.current?.abort(), [])
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || operation.current) return
    const controller = new AbortController()
    operation.current = controller
    setReading(true)
    onReading(true)
    setError('')
    try {
      // Some Android pickers return a generic MIME type for camera JPEGs.
      let source: Blob = file
      if (file.type !== 'image/jpeg' && file.size <= 25 * 1024 * 1024) {
        const header = new Uint8Array(await file.slice(0, 3).arrayBuffer())
        if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
          source = file.slice(0, file.size, 'image/jpeg')
        }
      }
      if (controller.signal.aborted) return
      const compressed = await compressImage(source)
      if (controller.signal.aborted) return
      const encoded = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject()
        reader.onerror = reject
        reader.readAsDataURL(compressed)
      })
      if (!controller.signal.aborted) onChange(encoded)
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error && error.name !== 'EncodingError'
        ? error.message : '浏览器无法读取这张照片，原有封面已保留。')
    } finally {
      operation.current = null
      if (!controller.signal.aborted) { setReading(false); onReading(false) }
    }
  }
  return <div className="memory-photo-field"><span>{label}</span><div><MemoryImage src={value} alt={`${label}预览`} /><div><label className="memory-secondary-button">{reading ? '正在压缩…' : '选择图片'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" aria-label={`选择${label}`} disabled={reading} onChange={choose} hidden /></label><button type="button" className="memory-text-button" disabled={reading} onClick={() => onChange(null)}>移除图片</button><p>支持 25 MiB 以内的 JPG、PNG、WebP、AVIF 或 GIF，选择后自动压缩。</p></div></div>{error && <small role="alert">{error}</small>}</div>
}

function MemoryForm({ initial, onSave, onCancel }: { initial?: TravelMemory; onSave: (input: MemoryInput) => Promise<void>; onCancel: () => void }) {
  const [value, setValue] = useState<MemoryInput>(() => initial ? {
    title: initial.title, destination: initial.destination, country: initial.country, startDate: initial.startDate,
    endDate: initial.endDate, coverImageUrl: initial.coverImageUrl, photoCount: initial.photoCount,
    reflection: initial.reflection, story: initial.story, favorite: initial.favorite,
    favoriteImageUrl: initial.favoriteImageUrl, favoriteCaption: initial.favoriteCaption,
  } : { title: '', destination: '', country: '', startDate: '', endDate: '', coverImageUrl: null, photoCount: 0, reflection: '', story: '', favorite: false, favoriteImageUrl: null, favoriteCaption: '' })
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [reading, setReading] = useState({ cover: false, moment: false })
  function set<K extends keyof MemoryInput>(key: K, next: MemoryInput[K]) { setValue(current => ({ ...current, [key]: next })) }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!value.title.trim() || !value.destination.trim()) { setError('请填写回忆标题和目的地。'); return }
    if (reading.cover || reading.moment) { setError('图片仍在读取，请稍等片刻。'); return }
    if (value.endDate < value.startDate) { setError('返程日期不能早于出发日期。'); return }
    setBusy(true)
    try { await onSave({ ...value, title: value.title.trim(), destination: value.destination.trim(), country: value.country?.trim() || null, reflection: value.reflection.trim(), story: value.story.trim(), favoriteCaption: value.favoriteCaption.trim() }) } catch (e) { setError(e instanceof Error ? e.message : '回忆保存失败，请重试。') } finally { setBusy(false) }
  }
  return <form className="memory-form" onSubmit={submit}><fieldset disabled={busy}>
    <label>回忆标题 *<input required maxLength={200} value={value.title} onChange={e => set('title', e.target.value)} placeholder="为这段旅行起一个名字" autoFocus /></label>
    <div className="memory-form__grid"><label>目的地 / 城市 *<input required maxLength={200} value={value.destination} onChange={e => set('destination', e.target.value)} placeholder="这次抵达的城市" /></label><label>国家 / 地区<input maxLength={100} value={value.country || ''} onChange={e => set('country', e.target.value)} placeholder="填写后计入旅行统计" /></label><label>出发日期 *<input type="date" required value={value.startDate} onChange={e => set('startDate', e.target.value)} /></label><label>返程日期 *<input type="date" required min={value.startDate || undefined} value={value.endDate} onChange={e => set('endDate', e.target.value)} /></label>{initial && <label>照片数量<input type="number" required min={0} max={1000000} step={1} value={value.photoCount} onChange={e => set('photoCount', Number(e.target.value))} /></label>}</div>
    <PhotoField label="旅行封面" value={value.coverImageUrl} onChange={next => set('coverImageUrl', next)} onReading={next => setReading(current => ({ ...current, cover: next }))} />
    {initial && <label>一句旅行感想<textarea rows={2} maxLength={500} value={value.reflection} onChange={e => set('reflection', e.target.value)} placeholder="旅途中，最想留下的一句话…" /></label>}
    {initial && <label>旅行回忆<textarea rows={6} maxLength={20000} value={value.story} onChange={e => set('story', e.target.value)} placeholder="记录发生过的小事、遇见的人，和当时的自己。" /></label>}
    <label className="memory-favorite-toggle"><input type="checkbox" checked={value.favorite} onChange={e => { set('favorite', e.target.checked); if (!e.target.checked) setReading(current => ({ ...current, moment: false })) }} /><span>设为 My Favorite Moment</span></label>
    {value.favorite && <div className="memory-form__moment"><PhotoField label="喜欢的瞬间照片" value={value.favoriteImageUrl || value.coverImageUrl} onChange={next => set('favoriteImageUrl', next)} onReading={next => setReading(current => ({ ...current, moment: next }))} /><label>这个瞬间的文字<textarea rows={3} maxLength={500} value={value.favoriteCaption} onChange={e => set('favoriteCaption', e.target.value)} placeholder="写几句话，留给以后的自己。" /></label><small>没有另外选择照片或文字时，使用这段回忆的封面与感想。</small></div>}
    {error && <p className="memory-form-error" role="alert">{error}</p>}
    <div className="memory-form__actions"><button className="memory-secondary-button" type="button" onClick={onCancel}>取消</button><button className="trips-journal__add" disabled={busy || reading.cover || reading.moment}>{busy ? '正在收好回忆…' : '保存回忆'}</button></div>
  </fieldset></form>
}

export function MemoryEditor({ open, initial, onSave, onClose }: { open: boolean; initial?: TravelMemory; onSave: (input: MemoryInput) => Promise<void>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (open && !dialog.current?.open) dialog.current?.showModal(); else if (!open) dialog.current?.close() }, [open])
  return <dialog ref={dialog} className="memory-editor" aria-labelledby="memory-editor-title" onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose() }}><span className="memory-editor__eyebrow">KEEP A LITTLE MOMENT</span><h2 id="memory-editor-title">{initial ? '编辑旅行回忆' : '记录旅行回忆'}</h2>{open && <MemoryForm key={initial?.id || 'new'} initial={initial} onSave={onSave} onCancel={onClose} />}</dialog>
}
