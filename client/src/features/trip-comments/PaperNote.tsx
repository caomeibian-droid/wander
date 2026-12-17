import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { TripComment } from './service'
import { NoteArtwork } from './NoteArtwork'
import { LONG_BASE_ROWS, LONG_FIRST_BASELINE, MAX_OPEN_ROWS, RULE_STEP, SHORT_BASELINES } from './paperLayout'
import { usePaperText } from './usePaperText'

export function PaperNote({ comment, own, total, onNext, onDismiss, onSave, onDelete, onHeightChange }: {
  comment: TripComment; own: boolean; total: number; onNext: () => void; onDismiss: () => void
  onSave: (content: string) => Promise<void>; onDelete: () => Promise<void>; onHeightChange: (height: number) => void
}) {
  const root = useRef<HTMLElement>(null)
  const { shortLines, longLines } = usePaperText(root, comment.content)
  const [state, setState] = useState<'opening' | 'open' | 'peeling' | 'closing'>('opening')
  const [expanded, setExpanded] = useState(false)
  const [readerPage, setReaderPage] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(comment.content)
  const [drag, setDrag] = useState({ x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const start = useRef<{ x: number; y: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useLayoutEffect(() => {
    if (!root.current) return
    const element = root.current
    const observer = new ResizeObserver(() => onHeightChange(element.offsetHeight))
    observer.observe(element)
    return () => observer.disconnect()
  }, [onHeightChange])
  useEffect(() => {
    const opening = setTimeout(() => setState('open'), 30)
    return () => { clearTimeout(opening); if (timer.current) clearTimeout(timer.current) }
  }, [])
  function close() { if (busy) return; setState('closing'); timer.current = setTimeout(onDismiss, 280) }
  function down(event: PointerEvent<HTMLButtonElement>) {
    if (editing || busy) return
    event.preventDefault(); event.stopPropagation()
    start.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId); setState('peeling')
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!start.current) return
    setDrag({ x: Math.max(-140, Math.min(140, event.clientX - start.current.x)), y: Math.max(-140, Math.min(140, event.clientY - start.current.y)) })
  }
  function up(event: PointerEvent<HTMLButtonElement>) {
    if (!start.current) return
    const distance = Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y)
    start.current = null
    if (distance >= 60) close()
    else { setDrag({ x: 0, y: 0 }); setState('open') }
  }
  const long = !editing && expanded
  const reading = readerPage !== null
  const lines = long ? longLines : shortLines
  const firstRow = reading ? readerPage * MAX_OPEN_ROWS : 0
  const displayed = lines.slice(firstRow, firstRow + (long ? MAX_OPEN_ROWS : 4))
  const overflow = !reading && lines.length > displayed.length
  const extraRows = long ? Math.max(0, displayed.length - LONG_BASE_ROWS) : 0
  const pages = Math.max(1, Math.ceil(longLines.length / MAX_OPEN_ROWS))
  const distance = Math.hypot(drag.x, drag.y)
  const rotation = [...comment.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5 * .6 - 1.2
  const style = { '--note-angle': `${rotation}deg`, '--peel-x': `${drag.x * .45}px`, '--peel-y': `${drag.y * .45}px`, '--peel-angle': `${drag.x * .07}deg`, '--tape-opacity': Math.max(.12, .7 - distance / 180), '--peel-shadow': `${5 + distance * .1}px`, '--extra-rows': extraRows, '--source-height': 1536 + extraRows * RULE_STEP * 1024 } as CSSProperties
  async function action(task: () => Promise<void>) { setBusy(true); setError(''); try { await task() } catch (e) { setError(e instanceof Error ? e.message : '操作失败，请重试') } finally { setBusy(false) } }
  return <article ref={root} className={`trip-paper-note note-png is-${state}${long ? ' uses-long-paper' : ''}`} style={style} aria-label={`${comment.authorName}的留言便签`}>
    <div className={`note-sheet ${long ? 'note-sheet--long' : 'note-sheet--short'}`}>
      <NoteArtwork long={long} extraRows={extraRows} />
      <header className="note-png-meta"><span title={comment.authorName}>{comment.authorType === "AI" && comment.avatarUrl && <img className="trip-mcp-avatar" alt="" referrerPolicy="no-referrer" src={comment.avatarUrl}/>} {comment.authorName}{comment.authorType === 'AI' && ' ✦'}</span><time dateTime={comment.createdAt}>{new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(new Date(comment.createdAt))}</time></header>
      {editing ? <form className="note-png-editor" onSubmit={event => { event.preventDefault(); if (!text.trim()) return; void action(async () => { await onSave(text.trim()); setEditing(false); setExpanded(false); setReaderPage(null) }) }}><textarea aria-label="修改留言" autoFocus maxLength={2000} value={text} onChange={event => setText(event.target.value)} /><div className="note-png-editor-actions"><button disabled={busy || !text.trim()}>完成</button><button type="button" onClick={() => { setText(comment.content); setEditing(false) }}>保留原文</button></div></form> : <div className="note-written-text" aria-label="留言正文">
        {displayed.map((line, index) => <div className="note-text-line" key={`${firstRow}-${index}`} style={{ top: `${(long ? LONG_FIRST_BASELINE + index * RULE_STEP : SHORT_BASELINES[index] / 1536) * 100}cqw` }}><span>{line || '\u00a0'}</span>{index === displayed.length - 1 && overflow && <button className="note-text-expand" onClick={() => { setExpanded(true); if (long) setReaderPage(0) }}>{long ? '… 查看完整留言' : '… 展开'}</button>}</div>)}
      </div>}
      <footer className="note-png-actions">
        {reading ? <><span className="note-reader-page">{readerPage + 1} / {pages}</span><button disabled={readerPage === 0} onClick={() => setReaderPage(page => Math.max(0, (page ?? 0) - 1))}>上一页</button><button disabled={readerPage >= pages - 1} onClick={() => setReaderPage(page => Math.min(pages - 1, (page ?? 0) + 1))}>下一页</button></> : expanded && <button onClick={() => setExpanded(false)}>折回短笺</button>}
        {reading && <button onClick={() => { setReaderPage(null); setExpanded(false) }}>返回便签</button>}
        {total > 1 && !editing && !reading && <button disabled={busy} onClick={onNext}>查看另外 {total - 1} 条</button>}
        {own && !editing && !reading && <><button disabled={busy} onClick={() => { setText(comment.content); setEditing(true) }}>修改</button><button disabled={busy} onClick={() => { if (window.confirm('永久删除这条留言？拖动纸角只会收起便签，不会删除。')) void action(onDelete) }}>删除留言</button></>}
        {error && <span className="trip-note-error" role="alert" title={error}>{error}</span>}
      </footer>
      <button className="trip-note-peel" aria-label="撕下便签，仅收起不删除" title="向外拖动纸角，撕下并收好便签" disabled={busy || editing} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { start.current = null; setDrag({ x: 0, y: 0 }); setState('open') }} onClick={event => { if (event.detail === 0) close() }}><span aria-hidden="true" /></button>
      <span className="trip-note-peel-hint">拖动纸角收好</span>
    </div>
  </article>
}
