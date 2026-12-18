import { useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { request } from '../../api/client'
import { AuthModal } from '../../components/home/AuthModal'
import { memoryService, type TravelMemory } from '../memories/model'
import { useAuth } from '../../store/auth'
import type { Trip } from '../../types'
import './chatgpt-connection.css'

const consentCopy = '连接后，小机可以陪你访问「和小机一起」的旅行与明确关联的回忆，并使用 Wander 提供的旅行协作能力，包括编辑行程、留言、添加回忆纸条和创建私人社区草稿。你可以随时断开连接。'
interface MemoryLink { memoryId: string; title: string }
const oauthKeys = ['client_id', 'redirect_uri', 'response_type', 'resource', 'scope', 'state', 'code_challenge', 'code_challenge_method']
interface Connection { displayName: string; avatarUrl: string | null; connected: boolean; revoked: boolean; scopes: string[] }

function message(error: unknown) {
  return error instanceof Error ? error.message : '操作失败，请重试'
}

export function ChatGptConnection({ trip }: { trip?: Trip }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const path = '/mcp/connection'
  const linkPath = trip ? `/trips/${trip.id}/linked-memory` : null
  const [memories, setMemories] = useState<TravelMemory[]>([])
  const [linked, setLinked] = useState('')
  const [status, setStatus] = useState<Connection>()
  const [name, setName] = useState('小机')
  const [avatar, setAvatar] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function open() {
    dialog.current?.showModal()
    setError(''); setNotice(''); setBusy(true)
    try {
      const [connection, items, link] = await Promise.all([request<Connection>(path), linkPath ? memoryService.list() : [], linkPath ? request<MemoryLink | null>(linkPath) : null])
      setMemories(items); setLinked(link?.memoryId ?? '')
      setStatus(connection); setName(connection.displayName); setAvatar(connection.avatarUrl ?? '')
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      setStatus(await request<Connection>(path, { method: 'PUT', body: JSON.stringify({ displayName: name, avatarUrl: avatar }) }))
      setNotice('已保存小机资料')
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }

  async function disconnect() {
    if (!window.confirm('断开后，小机将失去这个账号的旅行协作权限。确定断开？')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await request<void>(path, { method: 'DELETE' })
      setStatus(current => current && ({ ...current, connected: false, revoked: true }))
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }

  async function saveLink() {
    if (!linkPath) return
    setBusy(true); setError(''); setNotice('')
    try {
      await request<MemoryLink | null>(linkPath, { method: 'PUT', body: JSON.stringify({ memoryId: linked || null }) })
      setNotice('已保存回忆关联')
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }

  return <>
    <button type="button" className={trip ? undefined : 'button ghost'} onClick={() => void open()}>连接我的小机</button>
    <dialog ref={dialog} className="book-edit trip-mcp-paper" aria-label="连接我的小机">
      <h2>连接我的小机</h2>
      {trip && <p>{trip.title} · {trip.destination}</p>}
      <p role="status">{status?.connected ? '已连接 ChatGPT' : status?.revoked ? '连接已断开' : status ? '尚未连接' : ''}</p>
      <p>{consentCopy}</p>
      {status?.connected && !status.scopes.includes('plan:write') && <p>旧连接仍可使用原旅行。重新授权后可开启账号级协作。</p>}
      <form className="trip-form" onSubmit={save}>
        {avatar.startsWith('https://') && <img className="trip-mcp-avatar" src={avatar} alt="小机头像预览" referrerPolicy="no-referrer"/>}
        <label>小机显示名称<input required maxLength={80} value={name} onChange={event => setName(event.target.value)}/></label>
        <label>小机头像（可选）<input type="url" maxLength={1000} placeholder="https://…" value={avatar} onChange={event => setAvatar(event.target.value)}/></label>
        <div className="form-actions">
          <button className="button ghost" type="button" onClick={() => dialog.current?.close()}>关闭</button>
          {status?.connected && <button className="button ghost" disabled={busy} type="button" onClick={() => void disconnect()}>断开连接</button>}
          <button className="button primary" disabled={busy}>保存小机资料</button>
        </div>
      </form>
      {linkPath && <div className="trip-form">
        <label>这趟旅行的回忆<select value={linked} onChange={event => setLinked(event.target.value)}>
          <option value="">未关联回忆</option>
          {memories.map(item => <option key={item.id} value={item.id}>{item.title} · {item.destination}</option>)}
        </select></label>
        <button type="button" className="button ghost" disabled={busy} onClick={() => void saveLink()}>保存回忆关联</button>
      </div>}
      {notice && <p role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </dialog>
  </>
}

export function ChatGptConsent() {
  const [query] = useSearchParams()
  const user = useAuth(state => state.user)
  const [login, setLogin] = useState(!user)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function complete(deny: boolean) {
    setBusy(true); setError('')
    try {
      const fields = Object.fromEntries(oauthKeys.filter(key => query.has(key)).map(key => [key, query.get(key)]))
      const callback = await request<string>('/mcp/authorize', {
        method: 'POST', body: JSON.stringify({ ...fields, deny }),
      })
      window.location.assign(callback)
    } catch (error) { setError(message(error)); setBusy(false) }
  }

  return <main className="trip-mcp-consent trip-mcp-paper" aria-labelledby="trip-mcp-title">
    <AuthModal open={login && !user} onClose={() => setLogin(false)}/>
    <h1 id="trip-mcp-title">连接我的小机</h1>
    <p>{consentCopy}</p>
    {user ? <form className="trip-form" onSubmit={event => { event.preventDefault(); void complete(false) }}>
      <div className="form-actions">
        <button className="button ghost" disabled={busy} type="button" onClick={() => void complete(true)}>拒绝</button>
        <button className="button primary" disabled={busy}>连接我的小机</button>
      </div>
    </form> : <button className="button primary" onClick={() => setLogin(true)}>登录 Wander</button>}
    {error && <p className="error" role="alert">{error}</p>}
  </main>
}
