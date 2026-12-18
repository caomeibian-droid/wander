import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { request } from '../../api/client'
import { useAuth } from '../../store/auth'
import './community-bell.css'

interface Notice { id: string; postId: string; title: string; author: string; body: string; read: boolean }
type Inbox = { unread: number; items: Notice[] }
const path = '/community/me/notices'

export function CommunityBell({ onLogin }: { onLogin: () => void }) {
  const userId = useAuth(state => state.user?.id)
  const navigate = useNavigate()
  const [data, setData] = useState<{ owner: number; inbox: Inbox }>()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const inbox = data && data.owner === userId ? data.inbox : undefined

  useEffect(() => {
    if (userId === undefined) return
    const controller = new AbortController()
    function refresh() {
      if (document.hidden) return
      void request<Inbox>(path, { signal: controller.signal }).then(result => {
        if (!controller.signal.aborted) { setData({ owner: userId!, inbox: result }); setError('') }
      }).catch(() => { if (!controller.signal.aborted) setError('暂时无法读取消息。') })
    }
    refresh()
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [userId, open])

  async function view(item: Notice) {
    try {
      if (!item.read) await request<void>(path + '/' + item.id + '/read', { method: 'PUT' })
      setOpen(false)
      navigate('/community?post=' + encodeURIComponent(item.postId))
    } catch { setError('暂时无法打开这条消息，请重试。') }
  }

  return <div className="community-bell" onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
    <button className="icon-btn" type="button" aria-expanded={open && !!userId}
      aria-label={inbox?.unread ? '消息通知，' + inbox.unread + ' 条未读' : '消息通知'}
      onClick={() => userId ? setOpen(value => !value) : onLogin()}>
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M15.2 13.4V9.1a5.2 5.2 0 0 0-10.4 0v4.3L3.4 15.4h13.2l-1.4-2Z"/><path d="M8.3 17.4a1.9 1.9 0 0 0 3.4 0"/></svg>
      {!!inbox?.unread && <span className="icon-btn__dot"/>}
    </button>
    {open && userId && <section className="community-inbox" aria-label="帖子留言通知">
      <strong>帖子留言{inbox?.unread ? ' · ' + inbox.unread + ' 条未读' : ''}</strong>
      {error && <p role="alert">{error}</p>}
      {inbox ? inbox.items.length ? inbox.items.map(item => <button key={item.id} type="button" onClick={() => void view(item)}>
        <b>{!item.read && '● '}{item.author} 留言 · {item.title}</b><span>{item.body}</span>
      </button>) : <p>还没有收到留言。</p> : !error && <p>正在读取消息…</p>}
    </section>}
  </div>
}
