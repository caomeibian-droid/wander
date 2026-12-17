import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../store/auth'
import { memoryContent, type SavedCollage } from './contentService'

export function MemoryCollage({ memoryId }: { memoryId: string }) {
 const userId = useAuth(state => state.user?.id), frame = useRef<HTMLIFrameElement>(null), dirty = useRef(false)
 const [height, setHeight] = useState(800)

 useEffect(() => {
  if (!userId) return
  dirty.current = false
  const controller = new AbortController()
  const iframe = frame.current
  let saved: SavedCollage | null = null
  let loading = false, saving = false

  function send(type: string, data?: object) {
   iframe?.contentWindow?.postMessage({ type, ...data }, location.origin)
  }
  function errorText(error: unknown) {
   return error instanceof Error ? error.message : '无法保存，请稍后重试。'
  }
  async function load() {
   if (loading) return
   loading = true
   try {
    const result = await memoryContent.collage(memoryId, controller.signal)
    if (controller.signal.aborted) return
    saved = result
    send('collage-loaded', result)
   } catch (error) {
    if (!controller.signal.aborted) send('collage-load-error', { error: errorText(error) })
   } finally { loading = false }
  }
  async function save(document: Record<string, unknown>) {
   if (saving || !saved) return
   saving = true
   try {
    const result = await memoryContent.saveCollage(memoryId, saved.version, document, controller.signal)
    if (controller.signal.aborted) return
    saved = result
    dirty.current = false
    send('collage-saved', result)
   } catch (error) {
    if (!controller.signal.aborted) send('collage-save-error', { error: errorText(error) })
   } finally { saving = false }
  }
  function receive(event: MessageEvent) {
   if (event.origin !== location.origin || event.source !== iframe?.contentWindow) return
   if (event.data?.type === 'collage-height' && Number.isFinite(event.data.height)) {
    setHeight(Math.max(300, Math.min(10000, event.data.height)))
   }
   if (event.data?.type === 'collage-state') {
    dirty.current = event.data.dirty === true
    iframe?.parentElement?.classList.toggle('is-collage-editing', event.data.editing === true)
   }
   if (event.data?.type === 'collage-load') void load()
   if (event.data?.type === 'collage-save' && event.data.collage) void save(event.data.collage)
  }
  function requestLoad() { send('collage-connect'); send('collage-resize-request') }
  function leave(event: BeforeUnloadEvent) { if (dirty.current) { event.preventDefault(); event.returnValue = '' } }
  function navigate(event: MouseEvent) {
   if (event.target instanceof Element && event.target.closest('a[href]') && dirty.current
       && !confirm('这一页排版尚未保存，确定离开？')) {
    event.preventDefault()
    event.stopPropagation()
   }
  }
  window.addEventListener('message', receive)
  window.addEventListener('beforeunload', leave)
  document.addEventListener('click', navigate, true)
  iframe?.addEventListener('load', requestLoad)
  requestLoad()
  return () => {
   controller.abort()
   iframe?.removeEventListener('load', requestLoad)
   window.removeEventListener('message', receive)
   window.removeEventListener('beforeunload', leave)
   document.removeEventListener('click', navigate, true)
   iframe?.parentElement?.classList.remove('is-collage-editing')
  }
 }, [memoryId, userId])

 if (!userId) return null
 return <iframe key={`${userId}-${memoryId}`} ref={frame} className="memory-collage-frame" title="这一页的回忆拼贴编辑器"
  src={`/memory-collage/index.html?user=${userId}&memory=${memoryId}`} style={{ height }} />
}
