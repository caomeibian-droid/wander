import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MemoryBox } from '../features/memories/MemoryBox'
import { MemoryCollage } from '../features/memories/MemoryCollage'
import { MemoryShell } from '../features/memories/MemoryShell'
import { MemoryHero } from '../features/memories/MemoryHero'
import { MemoryImage } from '../features/memories/MemoryImage'
import { MemoryEditor } from '../features/memories/MemoryEditor'
import { MemoryGlyph } from '../features/memories/MemoryGlyph'
import { memoryDays, memoryService, type MemoryInput, type TravelMemory } from '../features/memories/model'

export function MemoryDetailPage() {
  const { id } = useParams(), navigate = useNavigate()
  const [memory, setMemory] = useState<TravelMemory | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [reload, setReload] = useState(0)
  useEffect(() => { if (!id) return; let active = true; setLoading(true); setError(''); memoryService.get(id).then(entry => { if (active) setMemory(entry) }).catch(e => { if (active) setError(e instanceof Error ? e.message : '回忆加载失败') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [id, reload])
  async function update(input: MemoryInput) { if (!memory) return; setMemory(await memoryService.update(memory.id, input)); setEditing(false) }
  async function favorite() { if (!memory) return; setBusy(true); setError(''); try { setMemory(await memoryService.favorite(memory.id, !memory.favorite)) } catch (e) { setError(e instanceof Error ? e.message : '保存失败') } finally { setBusy(false) } }
  async function remove() { if (!memory || !window.confirm(`删除“${memory.title}”这段旅行回忆？`)) return; setBusy(true); try { await memoryService.remove(memory.id); navigate('/memories') } catch (e) { setError(e instanceof Error ? e.message : '删除失败'); setBusy(false) } }
  return <MemoryShell><MemoryHero /><div className="memory-detail-toolbar"><Link to="/memories">〈 返回旅行回忆</Link>{memory && <div><button className="memory-secondary-button" disabled={busy} onClick={() => setEditing(true)}>编辑回忆</button><button className="memory-text-button" disabled={busy} onClick={remove}>删除回忆</button></div>}</div>
    {error && <div className="memories-error" role="alert">{error}<button className="memory-text-button" onClick={() => setReload(value => value + 1)}>重新加载</button></div>}
    {loading ? <p className="memory-empty" role="status">正在翻开这一页回忆…</p> : memory && <article className="memory-detail-book"><section className="memory-detail-left"><figure className="memory-detail-photo"><MemoryImage src={memory.coverImageUrl} alt={`${memory.destination}旅行封面`} /><figcaption>A journey to remember ♡</figcaption>{!memory.coverImageUrl && <small>默认旅行封面</small>}</figure><span className="memory-detail-kicker">A JOURNEY TO REMEMBER</span><h1>{memory.title}</h1><div className="memory-detail-location"><MemoryGlyph kind="country" /><span>{[memory.country?.trim(), memory.destination?.trim()].filter(Boolean).filter((value, index, values) => values.indexOf(value) === index).join(' · ') || '旅行地点未填写'}</span></div><dl className="memory-detail-facts"><div><dt><MemoryGlyph kind="calendar" />旅行日期</dt><dd>{memory.startDate} — {memory.endDate}</dd></div><div><dt><MemoryGlyph kind="plane" />旅行天数</dt><dd>{memoryDays(memory)}天 · {Math.max(0, memoryDays(memory) - 1)}晚</dd></div><div><dt><MemoryGlyph kind="photo" />照片记录</dt><dd>{memory.photoCount.toLocaleString('zh-CN')} 张</dd></div></dl><button className={`memory-detail-favorite${memory.favorite ? ' is-selected' : ''}`} disabled={busy} aria-pressed={memory.favorite} onClick={favorite}><MemoryGlyph kind="star" />{memory.favorite ? '已留在喜欢的瞬间里' : '留作喜欢的瞬间'}</button><p className="memory-detail-date">记录于 {memory.createdAt.slice(0, 10)} · Wander.</p></section><section className="memory-detail-writing"><MemoryCollage memoryId={memory.id} /><MemoryBox key={memory.id} memoryId={memory.id} /></section></article>}
    <MemoryEditor open={editing} initial={memory || undefined} onSave={update} onClose={() => setEditing(false)} />
  </MemoryShell>
}
