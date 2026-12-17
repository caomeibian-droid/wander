import type { Trip } from '../../types'

export function TravelStats({ trips, loading, signedIn }: { trips: Trip[]; loading: boolean; signedIn: boolean }) {
  const hasData = signedIn && !loading && trips.length > 0
  return <aside className="travel-ticket" aria-label="旅行统计"><span className="travel-ticket__label">TRAVEL JOURNAL</span><div className="travel-ticket__body"><div><strong>…</strong><span>个国家</span></div><div><strong>…</strong><span>座城市</span></div><div><strong>{hasData ? trips.length : '…'}</strong><span>段旅行计划</span></div></div><span className="travel-ticket__mark" aria-hidden="true">✈</span></aside>
}
