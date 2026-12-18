import { memoryStatistics, type TravelMemory } from '../../features/memories/model'

export function TravelStats({ memories }: { memories: TravelMemory[] | null }) {
  const stats = memories ? memoryStatistics(memories) : null
  return <aside className="travel-ticket" aria-label="旅行回忆统计"><span className="travel-ticket__label">TRAVEL JOURNAL</span><div className="travel-ticket__body"><div><strong>{stats?.countries ?? '…'}</strong><span>个国家</span></div><div><strong>{stats?.cities ?? '…'}</strong><span>座城市</span></div><div><strong>{stats?.trips ?? '…'}</strong><span>段旅行回忆</span></div></div><span className="travel-ticket__mark" aria-hidden="true">✈</span></aside>
}
