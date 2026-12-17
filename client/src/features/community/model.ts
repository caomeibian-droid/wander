export type CommunityCategory = 'GUIDE' | 'JOURNAL' | 'QUESTION' | 'COMPANION'
export const categories: { value: CommunityCategory; label: string }[] = [
  { value: 'GUIDE', label: '攻略' }, { value: 'JOURNAL', label: '游记' },
  { value: 'QUESTION', label: '问答' }, { value: 'COMPANION', label: '同行' },
]
export interface Author { id: string; nickname: string; avatarUrl: string | null }
export interface Media { id: string; url: string; width: number; height: number }
export interface PostSummary {
  id: string; title: string; category: CommunityCategory; destination: string | null
  author: Author; cover: Media | null; likeCount: number; commentCount: number
  hasPoll: boolean; likedByMe: boolean; bookmarkedByMe: boolean; canEdit: boolean; createdAt: string; updatedAt: string
}
export interface Poll {
  title: string | null; options: { id: string; label: string; voteCount: number }[]
  voteCount: number; myOptionId: string | null
}
export interface CommunityPost extends PostSummary {
  body: string; version: number; media: Media[]; poll: Poll | null
}
export interface Comment {
  id: string; author: Author; body: string; createdAt: string; likeCount: number; likedByMe: boolean; canDelete: boolean
}
export interface Page<T> { items: T[]; page: number; pageSize: number; total: number }
export interface Like { likeCount: number; likedByMe: boolean }
