import { BASE, request } from '../../api/client'
import type { CommunityCategory, CommunityPost, Comment, Like, Page, Poll, PostSummary } from './model'
import type { NoteDraft } from './localNotes'
import { compressImage } from './images'

const base = '/community/posts'
const path = (id: string) => `${base}/${encodeURIComponent(id)}`
const comments = (id: string) => `${path(id)}/comments`
export const mediaUrl = (url: string) => `${BASE}${url}`

export interface AiDraft {
  id: string
  aiName: string
  document: {
    title: string; body: string; destination: string | null; category: CommunityCategory
    poll: { title: string | null; options: { label: string }[] } | null
  }
}
export function loadAiDrafts() { return request<AiDraft[]>('/community/drafts') }

export async function savePost(draft: NoteDraft, existing?: CommunityPost) {
  const form = new FormData()
  const media = []
  let uploadIndex = 0
  if (draft.media.length > 3) throw new Error('每篇最多上传 3 张图片。')
  for (const item of draft.media) {
    if ('file' in item) {
      form.append('files', await compressImage(item.file), 'community.jpg')
      media.push({ uploadIndex: uploadIndex++ })
    } else media.push({ existingId: item.id })
  }
  const post = {
    title: draft.title, body: draft.body, destination: draft.destination, category: draft.category,
    version: existing?.version, media,
    poll: draft.poll ? { title: draft.pollTitle, options: draft.poll } : null,
  }
  form.append('post', new Blob([JSON.stringify(post)], { type: 'application/json' }))
  const destination = existing ? path(existing.id) : draft.aiDraftId
    ? `/community/drafts/${encodeURIComponent(draft.aiDraftId)}/publish` : base
  return request<CommunityPost>(destination, { method: existing ? 'PATCH' : 'POST', body: form })
}

function relation<T>(url: string, active: boolean) {
  return request<T>(url, { method: active ? 'PUT' : 'DELETE' })
}

export const community = {
  list(category: CommunityCategory | '', keyword: string, page: number, signal: AbortSignal) {
    const query = new URLSearchParams({ page: String(page), pageSize: '20' })
    if (category) query.set('category', category)
    if (keyword) query.set('keyword', keyword)
    return request<Page<PostSummary>>(`${base}?${query}`, { signal })
  },
  mine: (keyword: string, page: number, signal: AbortSignal) => request<Page<PostSummary>>(`/community/me/posts?${new URLSearchParams({keyword,page:String(page)})}`, { signal }),
  bookmarks: (page: number, signal: AbortSignal) => request<Page<PostSummary>>(`/community/bookmarks?page=${page}&pageSize=20`, { signal }),
  get: (id: string, signal?: AbortSignal) => request<CommunityPost>(path(id), { signal }),
  delete: (id: string) => request<null>(path(id), { method: 'DELETE' }),
  like: (id: string, active: boolean) => relation<Like>(`${path(id)}/like`, active),
  bookmark: (id: string, active: boolean) => relation<{ bookmarkedByMe: boolean }>(`${path(id)}/bookmark`, active),
  comments: (id: string, page: number, signal?: AbortSignal) => request<Page<Comment>>(`${comments(id)}?page=${page}`, { signal }),
  comment: (id: string, body: string) => request<{ comment: Comment; commentCount: number }>(comments(id), { method: 'POST', body: JSON.stringify({ body }) }),
  deleteComment: (id: string, comment: string) => request<{ commentCount: number }>(`${comments(id)}/${comment}`, { method: 'DELETE' }),
  likeComment: (id: string, comment: string, active: boolean) => relation<Like>(`${comments(id)}/${comment}/like`, active),
  vote: (id: string, optionId: string) => request<Poll>(`${path(id)}/vote`, { method: 'PUT', body: JSON.stringify({ optionId }) }),
  withdraw: (id: string) => request<Poll>(`${path(id)}/vote`, { method: 'DELETE' }),
}
