import { CommunityBell } from '../components/home/CommunityBell'
import { AccountButton } from "../components/home/AccountButton"
import { useEffect, useMemo, useState } from 'react'
import { images } from '../assets/images'
import { NextDestinationCard } from '../components/home/NextDestinationCard'
import { RecentTripPolaroid } from '../components/home/RecentTripPolaroid'
import { TravelStats } from '../components/home/TravelStats'
import { memoryService, type TravelMemory } from '../features/memories/model'
import { tripService } from '../services/trips'
import { useAuth } from '../store/auth'
import type { Trip } from '../types'
import './kooboo.css'
import { Link } from 'react-router-dom'
import { AuthModal } from '../components/home/AuthModal'
import { SnowfallLayer } from '../components/home/SnowfallLayer'
import { KoobooDecor } from '../components/home/KoobooDecor'

function selectNextTrip(trips: Trip[]): Trip | undefined {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return trips
    .filter(trip => trip.status !== 'COMPLETED' && trip.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || b.updatedAt.localeCompare(a.updatedAt))[0]
}

export function HomePage({ initialAuth }: { initialAuth?: 'login' | 'register' }) {
  const [authOpen, setAuthOpen] = useState(Boolean(initialAuth))
  const user = useAuth(state => state.user)
  const [tripData, setTripData] = useState<{ userId: number; trips: Trip[] } | null>(null)
  const [memoryData, setMemoryData] = useState<{ userId: number; entries: TravelMemory[] } | null>(null)
  const [loading, setLoading] = useState(Boolean(user))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    let active = true
    memoryService.list().then(entries => {
      if (active) setMemoryData({ userId: user.id, entries })
    }).catch(() => { if (active) setMemoryData(null) })
    tripService.list().then(data => {
      if (active) { setTripData({ userId: user.id, trips: data }); setLoading(false) }
    }).catch(() => {
      if (active) { setError('旅行手帐暂时无法加载，请刷新重试。'); setLoading(false) }
    })
    return () => { active = false }
  }, [user])

  const trips = useMemo(() => tripData && user && tripData.userId === user.id ? tripData.trips : [], [tripData, user])
  const recentTrips = useMemo(() => [...trips].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [trips])
  const nextTrip = useMemo(() => selectNextTrip(trips), [trips])

  return <div className="kooboo-home"><SnowfallLayer/><AuthModal initialMode={initialAuth} open={authOpen} onClose={() => setAuthOpen(false)}/><div className="wb-canvas"><div className="wb-sheet"><KoobooDecor/><header className="site-head"><Link className="brand" to="/">Wander<span className="brand__dot">.</span></Link><nav className="site-nav" aria-label="主导航"><Link className="is-active" to="/">Home</Link><Link to="/trips">Trip</Link><Link to="/memories">Memories</Link><Link to="/community">Community</Link></nav><div className="head-actions"><label className="head-search"><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.4"/><path d="m12.8 12.8 3.4 3.4"/></svg><input type="search" placeholder="搜索旅行" aria-label="搜索旅行" readOnly/></label><CommunityBell onLogin={()=>setAuthOpen(true)}/><AccountButton onLogin={()=>setAuthOpen(true)}/></div></header><div className="wb-main"><section className="hero"><div className="hero__scene"><img className="hero__img" src={images.hero} alt="雪山、湖泊与湖畔小镇的冬日风景"/></div><div className="hero__content"><h1 className="hero__title">Where to next?</h1><p className="hero__sub">记录旅行灵感，规划下一次出发。</p></div>{<div className="hero__stats"><TravelStats memories={user && memoryData?.userId === user.id ? memoryData.entries : null}/></div>}</section>{error && <p role="alert">{error}</p>}<div className="board"><RecentTripPolaroid trip={recentTrips[0]} loading={loading} signedIn={Boolean(user)}/><NextDestinationCard trip={nextTrip} loading={loading} signedIn={Boolean(user)}/></div></div></div></div></div>
}
