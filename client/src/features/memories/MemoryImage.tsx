import { images, tripCover } from '../../assets/images'

export function MemoryImage({ src, alt, className = '', fallback = images.recent }: { src?: string | null; alt: string; className?: string; fallback?: string }) {
  return <img className={className} src={tripCover(src, fallback)} alt={alt} loading="lazy" onError={event => { if (event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback }} />
}
