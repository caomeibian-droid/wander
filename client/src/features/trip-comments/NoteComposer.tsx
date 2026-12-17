import type { CSSProperties, FormEvent } from 'react'
import { NoteArtwork } from './NoteArtwork'

export function NoteComposer({ style, name, text, onText, busy, onSubmit }: {
  style: CSSProperties; name: string; text: string; onText: (text: string) => void
  busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return <form className="trip-note-composer note-png" style={style} onSubmit={onSubmit}>
    <div className="note-sheet note-sheet--short">
      <NoteArtwork />
      <header className="note-png-meta"><span>{name}的便签</span></header>
      <div className="note-png-editor"><textarea autoFocus maxLength={2000} aria-label="留言内容" placeholder="在纸上写几句话…" value={text} onChange={event => onText(event.target.value)} /></div>
      <footer className="note-png-actions"><small>{text.length} / 2000</small><button disabled={busy || !text.trim()}>{busy ? '收好中…' : '完成'}</button></footer>
    </div>
  </form>
}
