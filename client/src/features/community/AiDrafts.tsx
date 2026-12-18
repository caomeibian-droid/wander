import { useRef, useState, type FormEvent } from 'react'
import { request } from '../../api/client'

interface DraftDocument {
  title: string
  body: string
  destination: string | null
  category: 'JOURNAL'
  poll: { title: string | null; options: { label: string }[] } | null
}
interface Draft { id: string; aiName: string; document: DraftDocument }
function errorMessage(error: unknown) { return error instanceof Error ? error.message : '操作失败，请重试' }

export function AiDrafts({ onPublish }: { onPublish: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [selection, setSelection] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function open() {
    setDrafts([]); setSelection(null); setError(''); setBusy(true)
    dialog.current?.showModal()
    try { setDrafts(await request<Draft[]>('/community/drafts')) }
    catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }

  function edit(field: 'title' | 'body' | 'destination', value: string) {
    setSelection(current => current && ({ ...current, document: { ...current.document, [field]: value } }))
  }

  async function publish(event: FormEvent) {
    event.preventDefault()
    if (!selection || busy) return
    setBusy(true); setError('')
    try {
      await request(`/community/drafts/${selection.id}/publish`, {
        method: 'POST', body: JSON.stringify({ ...selection.document, media: [] }),
      })
      dialog.current?.close()
      onPublish()
    } catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }

  return <>
    <button type="button" className="community-text-action" onClick={() => void open()}>小机草稿</button>
    <dialog ref={dialog} className="book-edit trip-mcp-paper" aria-label="小机草稿">
      <h2>小机草稿</h2>
      <button type="button" className="button ghost" onClick={() => dialog.current?.close()}>关闭</button>
      {error && <p className="error" role="alert">{error}</p>}
      {!selection && (busy ? <p role="status">正在加载草稿…</p> : drafts.length === 0 ? <p>还没有小机草稿。</p> :
        <ul>{drafts.map(draft => <li key={draft.id}><button className="community-text-action" type="button"
          onClick={() => { setSelection(draft); setError('') }}>{draft.document.title} · {draft.aiName}</button></li>)}</ul>)}
      {selection && <form className="trip-form" onSubmit={publish}>
        <p>{selection.aiName} 协助起草 · 仅你可见</p>
        <label>标题<input required value={selection.document.title} onChange={event => edit('title', event.target.value)}/></label>
        <label>正文<textarea required rows={7} value={selection.document.body} onChange={event => edit('body', event.target.value)}/></label>
        <label>目的地<input value={selection.document.destination ?? ''} onChange={event => edit('destination', event.target.value)}/></label>
        {selection.document.poll && <fieldset><legend>{selection.document.poll.title || '投票'}</legend>
          <ul>{selection.document.poll.options.map((option, i) => <li key={i}>{option.label}</li>)}</ul>
        </fieldset>}
        <div className="form-actions">
          <button type="button" className="button ghost" disabled={busy} onClick={() => setSelection(null)}>返回草稿</button>
          <button className="button primary" disabled={busy}>{busy ? '发布中…' : '确认发布 ♡'}</button>
        </div>
      </form>}
    </dialog>
  </>
}
