import { images } from '../../assets/images'
import { MemoryImage } from './MemoryImage'
import { MemoryGlyph } from './MemoryGlyph'
import { memoryStatistics, type TravelMemory } from './model'
import { useRef } from 'react'
import { MemoryWater } from './MemoryWater'

export function MemoryIntro({ memories, loading, onCreate }: { memories: TravelMemory[]; loading: boolean; onCreate: () => void }) {
  const stats = memoryStatistics(memories)
  const introRef = useRef<HTMLDivElement>(null)
  return <section className="memories-intro memories-intro--demo">
    <div className="memory-water-stage" ref={introRef}>
      <MemoryWater introRef={introRef} />
      <span className="memory-water-stage__label">MEMORIES / UNDER THE SURFACE</span>
      <figure className="memory-water-stage__photo"><MemoryImage src={memories[0]?.coverImageUrl} fallback={images.recent} alt="旅行回忆照片" /><figcaption>little moments ♡</figcaption></figure>
    </div>
    <div className="memories-intro__overview"><div className="memories-intro__counts" aria-label="回忆概览"><MemoryGlyph kind="plane" /><span>{loading ? '…' : stats.trips} Trips</span><i /><MemoryGlyph kind="city" /><span>{loading ? '…' : stats.cities} Cities</span></div></div>
    <div className="memories-toolbar"><div className="memories-toolbar__heading"><MemoryGlyph kind="photo" /><h1>旅行回忆</h1><span>TRAVEL MEMORIES</span></div><button className="trips-journal__add" onClick={onCreate}>＋ 记录回忆</button></div>
  </section>
}

