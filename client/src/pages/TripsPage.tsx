import { useEffect, useRef, useState } from 'react'
import { TripPolaroid } from '../components/trips/TripPolaroid'
import { TripsHeader } from '../components/trips/TripsHeader'
import { ChatGptConnection } from '../features/trip-mcp/ChatGptConnection'
import { TripForm } from '../components/TripForm'
import { AuthModal } from '../components/home/AuthModal'
import { KoobooDecor } from '../components/home/KoobooDecor'
import { images } from '../assets/images'
import { tripService } from '../services/trips'
import type { Trip, TripInput, TripStatus } from '../types'
import './kooboo.css'
import './trips.css'

const filters = [['ALL', '全部', '▦'], ['WISHLIST', '梦想清单', '♡'], ['PLANNING', '计划中', '▣'], ['COMPLETED', '已完成', '✓']] as const

export function TripsPage() {
  const [trips, setTrips] = useState<Trip[]>([])
  const [filter, setFilter] = useState<TripStatus | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const createDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { let active = true; tripService.list().then(data => { if (active) setTrips(data) }).catch(error => { if (active) setError(error instanceof Error ? error.message : '加载失败') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [])
  useEffect(() => { if (creating) createDialog.current?.showModal(); else createDialog.current?.close() }, [creating])
  async function create(value: TripInput) { const trip = await tripService.create(value); setTrips(current => [trip, ...current]); setCreating(false) }
  const query = search.trim().toLocaleLowerCase()
  const visible = trips.filter(trip => (filter === 'ALL' || trip.status === filter) && (!query || `${trip.title} ${trip.destination}`.toLocaleLowerCase().includes(query)))
  return <div className="kooboo-home trips-journal"><AuthModal open={accountOpen} onClose={() => setAccountOpen(false)}/><div className="wb-canvas"><div className="wb-sheet"><KoobooDecor/><TripsHeader search={search} onSearch={setSearch} onAccount={() => setAccountOpen(true)}/><div className="trips-journal__content"><section className="trips-journal__hero"><img src={images.hero} alt="雪山与湖畔小镇"/><div className="trips-journal__hero-copy"><span className="trips-journal__title-paper">My Trips <span aria-hidden="true">✈</span></span><p>我的旅行手帐 · 记录每一次出发与抵达</p></div></section><div className="trips-journal__toolbar"><div className="trips-journal__heading"><h1>我的旅行</h1><span>MY TRIPS</span></div><div className="trips-journal__actions"><ChatGptConnection/><button type="button" className="trips-journal__add" onClick={() => setCreating(true)}>＋ 添加旅行</button></div><nav className="trips-journal__filters" aria-label="筛选旅行状态">{filters.map(([key, label, icon]) => <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}><span aria-hidden="true">{icon}</span>{label}<small>({key === 'ALL' ? trips.length : trips.filter(trip => trip.status === key).length})</small></button>)}</nav></div><section className="trips-journal__collection" aria-label="我的旅行列表">{error ? <div className="trips-journal__empty" role="alert"><p>{error}</p><button type="button" onClick={() => window.location.reload()}>重新加载</button></div> : loading ? <div className="trips-journal__empty" role="status">正在翻阅你的旅行手帐…</div> : visible.length ? <div className="trips-journal__grid">{visible.map(trip => <TripPolaroid key={trip.id} trip={trip}/>)}</div> : <div className="trips-journal__empty"><span>Every journey starts with a wish.</span><h2>{query || filter !== 'ALL' ? '这一页，还没有旅行' : '你的下一站，会是哪里？'}</h2><p>{query ? '试试其他目的地或旅行名称。' : '把想去的远方，写进第一张旅行卡片。'}</p><button type="button" className="trips-journal__add" onClick={() => setCreating(true)}>＋ 添加旅行</button></div>}<div className="trips-journal__footnote"><i/><span>Wander. 把每一次出发写进手帐</span><i/></div></section></div></div></div><dialog className="trips-create" ref={createDialog} aria-labelledby="trips-create-title" onCancel={() => setCreating(false)} onClick={event => { if (event.target === event.currentTarget) setCreating(false) }}><div><span className="eyebrow">NEW JOURNEY</span><h2 id="trips-create-title">添加旅行</h2><TripForm onSave={create} onCancel={() => setCreating(false)}/></div></dialog></div>
}
