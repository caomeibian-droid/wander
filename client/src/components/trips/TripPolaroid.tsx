import { Link } from 'react-router-dom'
import { restoreTripCover, tripCover } from '../../assets/images'
import type { Trip } from '../../types'

const labels = { WISHLIST: '♡ 梦想清单', PLANNING: '◷ 计划中', COMPLETED: '✓ 已完成' }

export function TripPolaroid({ trip }: { trip: Trip }) {
  const days = Math.max(1, Math.round((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000) + 1)
  return <Link className="journey-photo" to={`/trips/${trip.id}`} state={{trip}} viewTransition>
    <span className="journey-photo__tape" aria-hidden="true"/>
    <div className="journey-photo__image" style={{viewTransitionName:`trip-photo-${trip.id}`}}><img onError={restoreTripCover} src={tripCover(trip.coverImageUrl)} alt={trip.destination} loading="lazy"/><span className={`journey-photo__sticker journey-photo__sticker--${trip.status.toLowerCase()}`}>{labels[trip.status]}</span></div>
    <div className="journey-photo__paper"><div className="journey-photo__heading"><h2>{trip.destination}</h2><span aria-hidden="true">✧</span></div><p className="journey-photo__dates">{trip.startDate.replaceAll('-', '.')} — {trip.endDate.replaceAll('-', '.')}</p><p className="journey-photo__name">{trip.title}</p><dl className="journey-photo__facts"><div><dt>预算</dt><dd>¥{Number(trip.budget).toLocaleString('zh-CN')}</dd></div><div><dt>天数</dt><dd>{days}天</dd></div><div><dt>期待值</dt><dd>{trip.expectationRating * 20}%</dd></div></dl><div className="journey-photo__preparation"><span>准备进度</span><span>{trip.preparationProgress}%</span></div><progress max="100" value={trip.preparationProgress} aria-label={`${trip.destination}准备进度`}/></div>
  </Link>
}
