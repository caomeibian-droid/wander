import { request } from '../../api/client'
export interface TripComment {
  id: string; tripId: number; authorId: number | null; authorType: 'USER' | 'AI'
  authorName: string; avatarUrl: string | null; content: string; anchorType: 'POSITION' | 'TARGET'
  section: string | null; xRatio: number | null; yRatio: number | null
  targetType: string | null; targetId: string | null; createdAt: string; updatedAt: string
}
export interface Member { userId: number; nickname: string; email: string }
export interface PositionAnchor { section: string; xRatio: number; yRatio: number }
export interface CommentThread { owner: boolean; items: TripComment[]; members: Member[] }
const path = (trip: number) => `/trips/${trip}/comments`
export const commentService = {
  list: (trip: number) => request<CommentThread>(path(trip)),
  create: (trip: number, anchor: PositionAnchor, content: string) => request<TripComment>(path(trip), { method: 'POST', body: JSON.stringify({ ...anchor, content }) }),
  edit: (trip: number, id: string, content: string) => request<TripComment>(`${path(trip)}/${id}`, { method: 'PATCH', body: JSON.stringify({ content }) }),
  remove: (trip: number, id: string) => request<void>(`${path(trip)}/${id}`, { method: 'DELETE' }),
  invite: (trip: number, email: string) => request<Member[]>(`${path(trip)}/members`, { method: 'POST', body: JSON.stringify({ email }) }),
  revoke: (trip: number, user: number) => request<void>(`${path(trip)}/members/${user}`, { method: 'DELETE' }),
}
