import { request } from '../../api/client'

export interface TravelMemory {
  id: string; userId: number; title: string; destination: string; country: string | null
  startDate: string; endDate: string; coverImageUrl: string | null; photoCount: number
  reflection: string; story: string; favorite: boolean; favoriteImageUrl: string | null
  favoriteCaption: string; createdAt: string; updatedAt: string
}
export type MemoryInput = Omit<TravelMemory, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
export const memoryService = {
  list: () => request<TravelMemory[]>('/memories'),
  get: (id: string) => request<TravelMemory>(`/memories/${id}`),
  create: (input: MemoryInput) => request<TravelMemory>('/memories', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: MemoryInput) => request<TravelMemory>(`/memories/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  favorite: (id: string, favorite: boolean) => request<TravelMemory>(`/memories/${id}/favorite`, { method: 'PATCH', body: JSON.stringify({ favorite }) }),
  remove: (id: string) => request<void>(`/memories/${id}`, { method: 'DELETE' }),
}
export const memoryDays = (memory: Pick<TravelMemory, 'startDate' | 'endDate'>) => Math.round((Date.parse(memory.endDate) - Date.parse(memory.startDate)) / 86400000) + 1
export function memoryStatistics(memories: TravelMemory[]) {
  const normalize = (value: string) => value.trim().toLocaleLowerCase()
  return {
    trips: memories.length,
    countries: new Set(memories.map(m => normalize(m.country || '')).filter(Boolean)).size,
    cities: new Set(memories.map(m => `${normalize(m.country || '')}:${normalize(m.destination)}`)).size,
    days: memories.reduce((total, memory) => total + memoryDays(memory), 0),
  }
}
export function replaceMemory(memories: TravelMemory[], updated: TravelMemory) {
  const next = memories.some(m => m.id === updated.id) ? memories.map(m => m.id === updated.id ? updated : m) : [updated, ...memories]
  return next.map(m => updated.favorite && m.id !== updated.id ? { ...m, favorite: false } : m)
}
