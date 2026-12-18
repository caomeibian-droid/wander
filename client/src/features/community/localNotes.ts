import type { CommunityCategory, Media } from './model'

export type NoteMedia = { id: string; file: Blob } | Media
export interface DraftOption { id?: string; label: string }
export interface NoteDraft {
  title: string; body: string; category: CommunityCategory; destination: string
  media: NoteMedia[]; poll: DraftOption[] | null; pollTitle: string; aiDraftId?: string
}
interface LegacyDraft {
  title?: string; body?: string; category?: CommunityCategory; destination?: string
  media?: { id: string; kind?: string; file?: Blob }[]
  poll?: (string | DraftOption)[] | null; pollTitle?: string; aiDraftId?: string
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('wander-community-local', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('entries', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export const emptyDraft = (): NoteDraft => ({
  title: '', body: '', category: 'JOURNAL', destination: '', media: [], poll: null, pollTitle: '',
})

export async function loadDraft(owner: string) {
  const db = await openDatabase()
  try {
    const saved = await new Promise<LegacyDraft | null>((resolve, reject) => {
      const request = db.transaction('entries').objectStore('entries').get(`draft:${owner}`)
      request.onsuccess = () => resolve(request.result?.data || null)
      request.onerror = () => reject(request.error)
    })
    if (!saved) return null
    const media = (saved.media || []).flatMap(item => item.kind !== 'video' && item.file instanceof Blob &&
      item.file.type.startsWith('image/') ? [{ id: item.id, file: item.file }] : [])
    return {
      draft: { ...emptyDraft(), ...saved, media, poll: saved.poll?.map(item =>
        typeof item === 'string' ? { label: item } : item) ?? null } as NoteDraft,
      excluded: media.length !== (saved.media || []).length,
    }
  } finally { db.close() }
}

export async function saveDraft(owner: string, draft: NoteDraft | null) {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('entries', 'readwrite')
      const store = tx.objectStore('entries')
      const id = `draft:${owner}`
      if (draft) store.put({ id, kind: 'draft', owner, data: draft })
      else store.delete(id)
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}
