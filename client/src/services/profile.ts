import { BASE, request } from '../api/client'
import type { User } from '../types'

export function avatarSource(url: string | null) {
  return url?.startsWith('/profile/avatars/') ? `${BASE}${url}` : url
}

export const profileService = {
  get: (signal: AbortSignal) => request<User>('/profile', { signal }),
  save: (nickname: string, avatar: Blob | null) => {
    const form = new FormData()
    form.set('nickname', nickname)
    if (avatar) form.set('avatar', avatar, 'avatar.jpg')
    return request<User>('/profile', { method: 'PATCH', body: form })
  },
}
