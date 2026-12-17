import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { request } from '../../api/client'
import { AuthModal } from '../../components/home/AuthModal'
import { tripService } from '../../services/trips'
import { useAuth } from '../../store/auth'
import type { Trip } from '../../types'
import './chatgpt-connection.css'

function capabilities(scopes?: string[]) {
  return [['trip:read', '查看旅行'], ['plan:read', '查看行程'], ['trip:comment', '留言']]
    .filter(([key]) => !scopes?.length || scopes.includes(key)).map(([, label]) => label).join(' · ')
}
const oauthKeys = ['client_id', 'redirect_uri', 'response_type', 'resource', 'scope', 'state', 'code_challenge', 'code_challenge_method']
interface Connection { displayName: string; avatarUrl: string | null; connected: boolean; revoked: boolean; scopes: string[] }

function message(error: unknown) {
  return error instanceof Error ? error.message : '操作失败，请重试'
}

export function ChatGptConnection({ trip }: { trip: Trip }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const path = `/trips/${trip.id}/mcp-connection`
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
      const connection = await request<Connection>(path)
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
    if (!window.confirm('断开后，ChatGPT 将无法查看这趟旅行或留言。确定断开？')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await request<void>(path, { method: 'DELETE' })
      setStatus(current => current && ({ ...current, connected: false, revoked: true }))
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }

  return <>
    <button type="button" onClick={() => void open()}>连接我的小机</button>
    <dialog ref={dialog} className="book-edit trip-mcp-paper" aria-label="连接我的小机">
      <h2>连接我的小机</h2>
      <p>{trip.title} · {trip.destination}</p>
      <p role="status">{status?.connected ? '已连接 ChatGPT' : status?.revoked ? '连接已断开' : status ? '尚未连接' : ''}</p>
      <p>{capabilities(status?.connected ? status.scopes : undefined)}</p>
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
      <p>在 ChatGPT 添加 Wander 后，在授权页选择这趟旅行。</p>
      {notice && <p role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </dialog>
  </>
}

export function ChatGptConsent() {
  const [query] = useSearchParams()
  const user = useAuth(state => state.user)
  const [login, setLogin] = useState(!user)
  const [trips, setTrips] = useState<Trip[]>([])
  const [tripId, setTripId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const scope = query.get('scope')?.split(' ').filter(Boolean)
  const requested = capabilities(scope)

  useEffect(() => {
    if (!user) return
    let active = true
    tripService.list().then(items => {
      if (active) setTrips(items.filter(trip => trip.mode === 'AI' && trip.myRole === 'OWNER'))
    }).catch(error => { if (active) setError(message(error)) })
    return () => { active = false }
  }, [user])

  async function complete(deny: boolean) {
    setBusy(true); setError('')
    try {
      const fields = Object.fromEntries(oauthKeys.filter(key => query.has(key)).map(key => [key, query.get(key)]))
      const callback = await request<string>('/mcp/authorize', {
        method: 'POST', body: JSON.stringify({ ...fields, tripId: tripId ? Number(tripId) : null, deny }),
      })
      window.location.assign(callback)
    } catch (error) { setError(message(error)); setBusy(false) }
  }

  return <main className="trip-mcp-consent trip-mcp-paper" aria-labelledby="trip-mcp-title">
    <AuthModal open={login && !user} onClose={() => setLogin(false)}/>
    <h1 id="trip-mcp-title">连接我的小机</h1>
    <p>请选择授权给 ChatGPT 的一趟旅行。</p>
    <p>{requested}</p>
    {user ? <form className="trip-form" onSubmit={event => { event.preventDefault(); void complete(false) }}>
      <label>小机旅行<select required value={tripId} onChange={event => setTripId(event.target.value)}>
        <option value="">选择旅行</option>
        {trips.map(trip => <option key={trip.id} value={trip.id}>{trip.title} · {trip.destination} · {trip.startDate}</option>)}
      </select></label>
      <div className="form-actions">
        <button className="button ghost" disabled={busy} type="button" onClick={() => void complete(true)}>拒绝</button>
        <button className="button primary" disabled={busy || !tripId}>授权这趟旅行</button>
      </div>
    </form> : <button className="button primary" onClick={() => setLogin(true)}>登录 Wander</button>}
    {error && <p className="error" role="alert">{error}</p>}
  </main>
}
