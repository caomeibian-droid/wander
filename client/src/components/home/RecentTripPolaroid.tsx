import { Link } from 'react-router-dom'
import { images, restoreTripCover, tripCover } from '../../assets/images'
import type { Trip } from '../../types'

export function RecentTripPolaroid({ trip }: { trip?: Trip; loading: boolean; signedIn: boolean }) {
  const to = '/memories'
  return <aside className="recent"><div className="recent__stage"><div className="recent__map" aria-hidden="true"><svg viewBox="0 0 120 160" fill="none" stroke="currentColor"><path d="M12 0v160M40 0v160M70 0v160M100 0v160M0 30h120M0 65h120M0 100h120M0 135h120" opacity=".35"/><path d="m20 20 38 12 9 29 30 12-16 35-28 6-15 31-18-24 7-34-15-26Z" fill="currentColor" opacity=".4"/></svg></div><Link className="recent__polaroid" to={to}><div className="recent__photo"><img onError={restoreTripCover} src={tripCover(trip?.coverImageUrl, images.recent)} alt={trip?.destination || '雪山与湖泊'}/></div><div className="recent__cap"><p className="recent__eyebrow">LATEST TRIP<span aria-hidden="true"/></p><p className="recent__label">最近的旅行</p><span className="recent__signature" aria-hidden="true">Recent Trip</span></div></Link></div></aside>
}
