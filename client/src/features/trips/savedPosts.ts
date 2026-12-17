import { request } from '../../api/client'
import type { PostSummary } from '../community/model'
import type { Trip } from '../../types'

export interface TripOption {id:number;title:string;destination:string;startDate:string;added:boolean;myRole:Trip['myRole']}
export interface SavedPost {addedAt:string;post:PostSummary}
export interface SavedPosts {canManage:boolean;items:SavedPost[]}
export interface SavedPostChange {tripId:number;postId:string;added:boolean}

export const savedPostsService={
 options:(postId:string,signal?:AbortSignal)=>request<TripOption[]>(`/community/posts/${encodeURIComponent(postId)}/trip-options`,{signal}),
 list:(tripId:number,signal?:AbortSignal)=>request<SavedPosts>(`/trips/${tripId}/saved-posts`,{signal}),
 set:(tripId:number,postId:string,added:boolean)=>request<SavedPostChange>(
  `/trips/${tripId}/saved-posts/${encodeURIComponent(postId)}`,{method:added?'PUT':'DELETE'}),
}
