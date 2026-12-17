import { Link } from 'react-router-dom'
import type { Trip } from '../../types'

export function NextDestinationCard({ trip, loading }: { trip?: Trip; loading: boolean; signedIn: boolean }) {
  const to = '/trips'
  return <section className="next"><Link className="next-card" to={to}><div className="next-card__body"><p className="next-card__eyebrow">下一站期待 ✦</p><h2 className="next-card__title">{trip?.destination || (loading ? "正在载入" : "还没有添加旅行")}</h2><p className="next-card__meta">{trip?.startDate || "从一个想去的目的地开始吧！"}</p><p className="next-card__desc">{trip?.title}</p></div><span className="next-card__arrow">→</span></Link></section>
}
