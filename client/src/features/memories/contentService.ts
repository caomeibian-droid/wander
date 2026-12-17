import { request } from '../../api/client'

export interface SavedCollage {
  version: number
  collage: Record<string, unknown> | null
}

export interface SavedKeepsakes {
  items: string[]
  etag: string
}

const path = (id: string, resource: string) => `/memories/${encodeURIComponent(id)}/${resource}`

async function keepsakes(id: string, options?: RequestInit): Promise<SavedKeepsakes> {
  let etag = ''
  const items = await request<string[]>(path(id, 'keepsakes'), options, response => {
    etag = response.headers.get('ETag') || ''
  })
  if (!etag) throw new Error('无法读取纸条版本，请刷新后重试。')
  return { items, etag }
}

export const memoryContent = {
  collage: (id: string, signal: AbortSignal) => request<SavedCollage>(path(id, 'collage'), { signal }),
  saveCollage: (id: string, version: number, collage: Record<string, unknown>, signal: AbortSignal) =>
    request<SavedCollage>(path(id, 'collage'), { method: 'PUT', body: JSON.stringify({ version, collage }), signal }),
  keepsakes,
  saveKeepsakes: (id: string, items: string[], etag: string, signal: AbortSignal) =>
    keepsakes(id, { method: 'PUT', body: JSON.stringify(items), headers: { 'If-Match': etag }, signal }),
}
