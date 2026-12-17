import { images } from '../../assets/images'

export function MemoryHero() {
  return <section className="trips-journal__hero" aria-label="旅行回忆版头"><img src={images.hero} alt="雪山与湖畔小镇" /><div className="trips-journal__hero-copy"><span className="trips-journal__title-paper">Memories <span aria-hidden="true">✈</span></span><p>我的旅行回忆 · 珍藏每一次出发与抵达</p></div></section>
}
