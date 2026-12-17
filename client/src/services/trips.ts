import { request } from '../api/client'
import type { Trip, TripInput } from '../types'
export const tripService = { list: () => request<Trip[]>('/trips'), get: (id: string) => request<Trip>(`/trips/${id}`), create: (input: TripInput) => request<Trip>('/trips', { method: 'POST', body: JSON.stringify(input) }), update: (id: number, input: Partial<TripInput>) => request<Trip>(`/trips/${id}`, { method: 'PATCH', body: JSON.stringify(input) }), remove: (id: number) => request<void>(`/trips/${id}`, { method: 'DELETE' }) }
