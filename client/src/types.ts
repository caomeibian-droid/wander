export type TripStatus = 'WISHLIST' | 'PLANNING' | 'COMPLETED'
export interface User { id: number; email: string | null; nickname: string; avatarUrl: string | null }
export interface Trip { id: number; userId: number; mode: 'FRIEND' | 'AI'; myRole: 'OWNER' | 'MEMBER'; title: string; destination: string; country?: string | null; coverImageUrl: string | null; startDate: string; endDate: string; budget: number; status: TripStatus; expectationRating: number; preparationProgress: number; notes: string | null; createdAt: string; updatedAt: string }
export type TripInput = Pick<Trip, 'country' | 'title' | 'destination' | 'coverImageUrl' | 'startDate' | 'endDate' | 'budget' | 'status' | 'expectationRating' | 'preparationProgress' | 'notes'> & { mode?: Trip['mode'] }
export interface AuthResult { token: string; user: User }
