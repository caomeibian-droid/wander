import { Link } from 'react-router-dom'
import { MemoryGlyph } from './MemoryGlyph'
import { MemoryImage } from './MemoryImage'
import { memoryStatistics, type TravelMemory } from './model'

export function MemorySidebar({ memories, loading, error }: { memories: TravelMemory[]; loading: boolean; error: boolean }) {
  const stats = memoryStatistics(memories), favorite = memories.find(memory => memory.favorite)
  const values = [['plane', stats.trips, '旅行次数'], ['country', stats.countries, '去过的国家'], ['city', stats.cities, '探索城市'], ['calendar', stats.days, '累计天数']] as const
  return <aside className="memory-sidebar"><section className="memory-stat-paper"><h2>Travel Statistics</h2><dl>{values.map(([kind, value, label]) => <div key={kind}><dt><MemoryGlyph kind={kind} /><span>{label}</span></dt><dd>{loading || error ? '…' : value}</dd></div>)}</dl><small>统计已记录的回忆，未填写的国家不计入。</small><div className="memory-paper-mountains" aria-hidden="true"><MemoryGlyph kind="mountain" /><MemoryGlyph kind="mountain" /></div></section><section className="memory-favorite-paper"><h2>My Favorite Moment ♡</h2>{favorite ? <Link to={`/memories/${favorite.id}`} className="memory-favorite-moment"><figure><MemoryImage src={favorite.favoriteImageUrl || favorite.coverImageUrl} alt={`${favorite.destination}喜欢的瞬间`} /></figure><blockquote>{favorite.favoriteCaption || favorite.reflection || '这个瞬间，等你写下几句话。'}<cite>{favorite.destination}</cite></blockquote></Link> : <div className="memory-favorite-empty"><MemoryGlyph kind="photo" /><p>{loading ? '正在翻找喜欢的瞬间…' : error ? '加载回忆后，这一页就会展开。' : '点亮回忆卡片上的星星，把喜欢的瞬间留在这里。'}</p></div>}<div className="memory-paper-mountains" aria-hidden="true"><MemoryGlyph kind="mountain" /></div></section></aside>
}
