import { Link } from 'react-router-dom'
import { MemoryGlyph } from './MemoryGlyph'
import { MemoryImage } from './MemoryImage'
import { memoryDays, type TravelMemory } from './model'

export function MemoryCard({ memory, busy, onFavorite }: { memory: TravelMemory; busy: boolean; onFavorite: (memory: TravelMemory) => void }) {
  const days = memoryDays(memory)
  return <article className="memory-card">
    <Link className="memory-card__link" to={`/memories/${memory.id}`} aria-label={`查看${memory.title}`}>
      <div className="memory-card__cover"><MemoryImage src={memory.coverImageUrl} alt={`${memory.destination}旅行封面`} />{!memory.coverImageUrl && <small>默认封面</small>}</div>
      <div className="memory-card__copy"><h3>{memory.destination}{memory.country && <span> · {memory.country}</span>}</h3><div className="memory-card__facts"><span><MemoryGlyph kind="calendar" />{memory.startDate.replaceAll('-', '.')} — {memory.endDate.replaceAll('-', '.')}</span><span><MemoryGlyph kind="plane" />{days}天 · {Math.max(0, days - 1)}晚</span></div><p className="memory-card__photos"><MemoryGlyph kind="photo" />{memory.photoCount.toLocaleString('zh-CN')} 张照片</p><p className={`memory-card__reflection${!memory.reflection ? ' is-empty' : ''}`}>{memory.reflection || '还没有写下旅行感想。'}</p></div>
    </Link>
    <button type="button" className={`memory-favorite${memory.favorite ? ' is-selected' : ''}`} aria-label={`${memory.favorite ? '取消' : '设为'}喜欢的瞬间：${memory.title}`} aria-pressed={memory.favorite} disabled={busy} onClick={() => onFavorite(memory)}><MemoryGlyph kind="star" /></button>
  </article>
}
