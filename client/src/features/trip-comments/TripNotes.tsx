import { FriendMessageIcon } from './FriendMessageIcon'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useAuth } from '../../store/auth'
import { commentService, type Member, type PositionAnchor, type TripComment } from './service'
import { PaperNote } from './PaperNote'
import { NoteComposer } from './NoteComposer'
import './trip-comments.css'
import './note-png.css'

interface Point { x: number; y: number; visible: boolean }
interface Group { key: string; comments: TripComment[] }
const groupKey = (c: TripComment) => c.anchorType === 'TARGET' ? `target:${c.targetType}:${c.targetId}` : `position:${c.section}:${c.xRatio?.toFixed(2)}:${c.yRatio?.toFixed(2)}`

export function TripNotes({ tripId, rootRef, mode, onModeChange, owner, refreshAi }: {
  tripId: number; rootRef: RefObject<HTMLDivElement | null>; mode: boolean; onModeChange: (mode: boolean) => void; owner: boolean; refreshAi?: boolean
}) {
  const user = useAuth(state => state.user)
  const [items, setItems] = useState<TripComment[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [points, setPoints] = useState<Record<string, Point>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [selection, setSelection] = useState(0)
  const [noteHeight, setNoteHeight] = useState(0)
  const [draft, setDraft] = useState<PositionAnchor | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [email, setEmail] = useState('')
  const [notice, setNotice] = useState('')
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true; let active = true
    commentService.list(tripId).then(thread => { if (active) { setItems(thread.items); setMembers(thread.members) } }).catch(e => { if (active) setError(e instanceof Error ? e.message : '留言加载失败') })
    return () => { active = false; alive.current = false }
  }, [tripId])
  useEffect(() => {
    if (!refreshAi) return
    let active = true
    let pending = false
    async function refresh() {
      if (document.hidden || pending) return
      pending = true
      try {
        const thread = await commentService.list(tripId)
        if (active) setItems(current => [...current.filter(item => item.authorType !== 'AI'), ...thread.items.filter(item => item.authorType === 'AI')]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      } catch {
        // Keep the existing notes visible while waiting for the next refresh.
      } finally { pending = false }
    }
    const interval = window.setInterval(() => void refresh(), 8000)
    window.addEventListener('focus', refresh)
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('focus', refresh) }
  }, [tripId, refreshAi])
  const groups = useMemo(() => {
    const grouped = new Map<string, Group>()
    for (const item of items) { const key = groupKey(item); if (!grouped.has(key)) grouped.set(key, { key, comments: [] }); grouped.get(key)!.comments.push(item) }
    return [...grouped.values()]
  }, [items])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    let frame = 0, disposed = false
    function measure() {
      const book = root!.getBoundingClientRect(), next: Record<string, Point> = {}
      const targets = new Map([...root!.querySelectorAll<HTMLElement>('[data-note-target]')].map(el => [el.dataset.noteTarget!, el]))
      const sections = new Map([...root!.querySelectorAll<HTMLElement>('[data-note-section]')].map(el => [el.dataset.noteSection!, el]))
      function position(key: string, anchor: PositionAnchor) {
        const section = sections.get(anchor.section)
        if (!section) return
        const rect = section.getBoundingClientRect()
        next[key] = { x: rect.left - book.left + rect.width * anchor.xRatio, y: rect.top - book.top + rect.height * anchor.yRatio, visible: rect.height > 0 }
      }
      for (const group of groups) {
        const comment = group.comments[0]
        if (comment.anchorType === 'POSITION') position(group.key, { section: comment.section!, xRatio: comment.xRatio!, yRatio: comment.yRatio! })
        else {
          const target = targets.get(`${comment.targetType}:${comment.targetId}`)
          if (!target) continue
          const rect = target.getBoundingClientRect()
          let visible = rect.width > 0 && rect.height > 0
          for (let parent = target.parentElement; parent && parent !== root; parent = parent.parentElement) {
            if (/(auto|scroll|hidden)/.test(getComputedStyle(parent).overflowY)) {
              const clip = parent.getBoundingClientRect(); visible = visible && rect.top >= clip.top && rect.bottom <= clip.bottom
            }
          }
          next[group.key] = { x: Math.min(book.width - 16, rect.right - book.left + 8), y: rect.top - book.top + rect.height / 2, visible }
        }
      }
      if (draft) position('draft', draft)
      setPoints(next)
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    measure()
    const resize = new ResizeObserver(schedule); resize.observe(root)
    root.querySelectorAll('[data-note-section]').forEach(el => resize.observe(el))
    const mutation = new MutationObserver(schedule); mutation.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-note-target', 'data-note-section'] })
    root.addEventListener('scroll', schedule, true); window.addEventListener('resize', schedule)
    document.fonts.ready.then(() => { if (!disposed) schedule() })
    document.fonts.addEventListener('loadingdone', schedule)
    return () => { disposed = true; cancelAnimationFrame(frame); resize.disconnect(); mutation.disconnect(); root.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule); document.fonts.removeEventListener('loadingdone', schedule) }
  }, [groups, draft, rootRef])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    function click(event: MouseEvent) {
      const target = event.target as HTMLElement
      if (!mode || target.closest('.trip-notes-layer,button,input,textarea,select,a,label,form')) return
      const section = target.closest<HTMLElement>('[data-note-section]')
      if (!section || !root!.contains(section)) return
      if (draft && text.trim()) { setNotice('先完成这张便签，再选一个新位置。'); return }
      const rect = section.getBoundingClientRect()
      setDraft({ section: section.dataset.noteSection!, xRatio: Math.max(.02, Math.min(.98, (event.clientX - rect.left) / rect.width)), yRatio: Math.max(.02, Math.min(.98, (event.clientY - rect.top) / rect.height)) })
      setOpen(null); setText(''); setError('')
    }
    function key(event: KeyboardEvent) { if (event.key === 'Escape') { if (draft && text.trim() && !window.confirm('放弃这张尚未保存的便签？')) return; setOpen(null); setDraft(null); onModeChange(false) } }
    function outside(event: globalThis.PointerEvent) {
      if ((event.target as HTMLElement).closest('.trip-paper-note,.trip-comment-marker,.trip-note-composer')) return
      // An editor keeps its draft; regular expanded notes fold back on outside clicks.
      if (!(event.target as HTMLElement).closest('.trip-notes-layer')) setOpen(null)
    }
    root.addEventListener('click', click); document.addEventListener('keydown', key); document.addEventListener('pointerdown', outside)
    return () => { root.removeEventListener('click', click); document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', outside) }
  }, [mode, draft, text, onModeChange, rootRef])

  useEffect(() => { if (!mode) { setDraft(null); setOpen(null); setInviting(false) } }, [mode])
  async function action(task: () => Promise<void>) { setBusy(true); setError(''); try { await task() } catch (e) { setError(e instanceof Error ? e.message : '操作失败，请重试') } finally { if (alive.current) setBusy(false) } }
  function paperPosition(point: Point, height = 0) {
    const book = rootRef.current?.getBoundingClientRect()
    const width = rootRef.current?.clientWidth ?? 600
    const noteWidth = Math.min(420, window.innerWidth - 32)
    const minLeft = Math.max(16 - (book?.left ?? 0), width >= noteWidth + 16 ? 8 : -Infinity)
    const maxLeft = Math.min(window.innerWidth - 16 - (book?.left ?? 0) - noteWidth, width >= noteWidth + 16 ? width - noteWidth - 8 : Infinity)
    const paperHeight = height || noteWidth * 2 / 3
    const viewportTop = 16 - (book?.top ?? 0)
    const viewportBottom = window.innerHeight - 16 - (book?.top ?? 0) - paperHeight
    const preferredTop = Math.min((rootRef.current?.clientHeight ?? 800) - paperHeight - 8, point.y + 8)
    return { left: Math.max(minLeft, Math.min(maxLeft, point.x - 20)), top: Math.max(viewportTop, Math.min(viewportBottom, preferredTop)), width: noteWidth }
  }
  return <div className={`trip-notes-layer${mode ? ' is-commenting' : ''}`}>
    {mode && <aside className="trip-notes-instructions"><span>在纸页空白处轻点，留一张便签 · 再次点击「留言」退出</span>{owner && <button onClick={() => setInviting(!inviting)}>邀请朋友</button>}{notice && <small role="status">{notice}</small>}{inviting && <div className="trip-invite-paper"><form onSubmit={event => { event.preventDefault(); void action(async () => { setMembers(await commentService.invite(tripId, email)); setEmail(''); setNotice('已邀请。好友可在自己的 Trip 列表打开共同旅行。') }) }}><label>朋友的注册邮箱<input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="朋友已注册的邮箱" /></label><button disabled={busy}>邀请</button></form><p>受邀好友可以共同编辑旅行、行程和收藏攻略。</p><button onClick={() => { navigator.clipboard.writeText(location.href).then(() => setNotice('旅行链接已复制')).catch(() => setNotice('请复制浏览器地址栏中的旅行链接。')) }}>复制旅行链接</button>{members.map(member => <div key={member.userId}><span>{member.nickname}</span><button disabled={busy} onClick={() => { if (window.confirm(`取消 ${member.nickname} 的访问权限？`)) void action(async () => { await commentService.revoke(tripId, member.userId); setMembers(current => current.filter(m => m.userId !== member.userId)) }) }}>取消邀请</button></div>)}</div>}</aside>}
    {error && <p className="trip-notes-error" role="alert">{error}<button onClick={() => { setError(''); void action(async () => { const thread = await commentService.list(tripId); setItems(thread.items); setMembers(thread.members) }) }}>重新加载</button></p>}
    {groups.map(group => {
      const point = points[group.key]
      if (!point?.visible) return null
      const comment = group.comments[selection % group.comments.length]
      const isOpen = open === group.key
      return <div key={group.key}>
        <button className={`trip-comment-marker ${group.comments[0].authorType === 'AI' ? 'is-ai' : 'is-friend'}`} style={{ left: point.x, top: point.y }} aria-label={`${group.comments[0].authorName}${group.comments[0].authorType === 'AI' ? '在这里写了句话' : '留了一张便签'}${group.comments.length > 1 ? `，共${group.comments.length}条` : ''}`} title={`${group.comments[0].authorName}的留言`} aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : group.key); setSelection(0); setNoteHeight(0); setDraft(null) }}>{group.comments[0].authorType === 'AI' ? <span aria-hidden="true">✦</span> : <FriendMessageIcon />}{group.comments.length > 1 && <small>{group.comments.length}</small>}</button>
        {isOpen && <div className="trip-note-placement" style={paperPosition(point,noteHeight)}><PaperNote onHeightChange={setNoteHeight} key={comment.id} comment={comment} own={comment.authorType === 'USER' && comment.authorId === user?.id} total={group.comments.length} onNext={() => setSelection(current => current + 1)} onDismiss={() => setOpen(null)} onSave={async content => { const updated = await commentService.edit(tripId, comment.id, content); setItems(current => current.map(c => c.id === updated.id ? updated : c)) }} onDelete={async () => { await commentService.remove(tripId, comment.id); setItems(current => current.filter(c => c.id !== comment.id)); setSelection(0); setOpen(null) }} /></div>}
      </div>
    })}
    {draft && points.draft && <NoteComposer style={paperPosition(points.draft)} name={user?.nickname || '我'} text={text} onText={setText} busy={busy} onSubmit={event => { event.preventDefault(); if (!text.trim()) return; void action(async () => { const created = await commentService.create(tripId, draft, text.trim()); setItems(current => [created, ...current]); setDraft(null); setText(''); setNotice('便签已收好，点击小纸角可以展开。') }) }} />}
  </div>
}
