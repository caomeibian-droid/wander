import type { SyntheticEvent } from 'react'
import recentVillage from './recent-village.jpg'
import aurora from './aurora.png'
import seoul from './seoul.png'
import winterLake from './winter-lake.jpg'
import tripPlaceholder from './trip-placeholder.svg'

export const images = {
  hero: winterLake,
  recent: recentVillage,
  aurora,
  seoul,
  trip: tripPlaceholder,
  explore: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1200&q=85',
  memories: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?w=1200&q=85',
}

export function tripCover(coverImageUrl: string | null | undefined, fallback: string = images.trip): string {
  return coverImageUrl?.trim() || fallback
}

export function restoreTripCover(event: SyntheticEvent<HTMLImageElement>, fallback: string = images.recent) {
  const image = event.currentTarget
  if (image.getAttribute('src') !== fallback) image.src = fallback
}
