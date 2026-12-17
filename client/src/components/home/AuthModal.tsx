import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BASE } from '../../api/client'
import type { AuthResult } from '../../types'
import { authService } from '../../services/auth'
import { useAuth } from '../../store/auth'
import './auth-modal.css'

type Mode = 'login' | 'register'
function FieldIcon({ password = false }: { password?: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{password ? <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></> : <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></>}</svg>
}

export function AuthModal({ open, onClose, initialMode = 'login' }: { open: boolean; onClose: () => void; initialMode?: Mode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState('')
  const [nickname, setNickname] = useState('')
  const socialCleanup = useRef<(() => void) | null>(null)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [visible, setVisible] = useState(false)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [closing, setClosing] = useState(false)
  const login = useAuth(state => state.login)

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
    if (!open) dialog.current?.close()
    return () => { if (closeTimer.current) clearTimeout(closeTimer.current); socialCleanup.current?.() }
  }, [open])

  function close() {
    socialCleanup.current?.()
    setClosing(true)
    closeTimer.current = setTimeout(() => { dialog.current?.close(); setClosing(false); onClose() }, 170)
  }
  function switchMode(next: Mode) { setMode(next); setMessage(''); setPassword(''); setConfirmation(''); setVisible(false) }
  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage('')
    if (mode === 'register' && password !== confirmation) { setMessage('两次输入的密码不一致。'); return }
    if (mode === 'register' && (!nickname.trim() || nickname.includes('@'))) { setMessage('请填写昵称，不要使用邮箱。'); return }
    setBusy(true)
    try {
      if (mode === 'register') {
        await authService.register(email, password, nickname.trim())
        switchMode('login'); setMessage('账号已创建，请登录开启旅程。')
      } else { login(await authService.login(email, password), remember); close() }
    } catch (error) { setMessage(error instanceof Error ? error.message : '暂时无法完成，请稍后重试。') }
    finally { setBusy(false) }
  }

  function socialLogin(provider: '微信' | 'Google' | 'GitHub') {
    socialCleanup.current?.()
    setMessage('')
    const key = provider === '微信' ? 'wechat' : provider.toLowerCase()
    const url = new URL(`${BASE}/auth/oauth/${key}/start`, window.location.href)
    const popup = window.open(url.href, '_blank', 'popup,width=520,height=680')
    if (!popup) { setMessage('请允许浏览器打开授权窗口。'); return }
    const cleanup = () => {
      window.removeEventListener('message', receive)
      window.clearInterval(watch)
      window.clearTimeout(timeout)
      if (!popup.closed) popup.close()
      socialCleanup.current = null
    }
    function receive(event: MessageEvent<{ result?: AuthResult; error?: string }>) {
      if (event.origin !== url.origin || event.source !== popup || !event.data) return
      if (event.data.result) {
        login(event.data.result, remember)
        close()
      } else if (event.data.error) {
        cleanup()
        setMessage(event.data.error)
      }
    }
    const watch = window.setInterval(() => { if (popup.closed) cleanup() }, 500)
    const timeout = window.setTimeout(cleanup, 600_000)
    socialCleanup.current = cleanup
    window.addEventListener('message', receive)
  }

  return <dialog ref={dialog} className={`wander-auth${closing ? ' wander-auth--closing' : ''}`} aria-labelledby="auth-logo" onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="wander-auth__paper">
      <button type="button" className="wander-auth__close" aria-label="关闭登录弹窗" onClick={close}>×</button>
      <div className="wander-auth__mountains" aria-hidden="true"/>
      <h2 id="auth-logo" className="wander-auth__logo">Wander<span>.</span></h2>
      <div className="wander-auth__tabs" role="tablist" aria-label="登录或注册">{(['login', 'register'] as const).map(tab => <button key={tab} type="button" role="tab" aria-selected={mode === tab} aria-controls="auth-panel" id={`auth-${tab}`} onClick={() => switchMode(tab)}>{tab === 'login' ? '登录' : '注册'}</button>)}</div>
      <form id="auth-panel" role="tabpanel" aria-labelledby={`auth-${mode}`} onSubmit={submit} className="wander-auth__form">
        {mode === 'register' && <label className="wander-auth__field"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg><input aria-label="昵称" placeholder="请输入昵称" autoComplete="nickname" maxLength={40} value={nickname} onChange={event => setNickname(event.target.value)} required/></label>}
        <label className="wander-auth__field"><FieldIcon/><input aria-label="邮箱" placeholder="请输入邮箱" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required/></label>
        <label className="wander-auth__field"><FieldIcon password/><input aria-label="密码" placeholder={mode === 'register' ? '设置密码（至少 8 位）' : '请输入密码'} type={visible ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : 1} maxLength={72} value={password} onChange={event => setPassword(event.target.value)} required/><button type="button" aria-label={visible ? '隐藏密码' : '显示密码'} aria-pressed={visible} onClick={() => setVisible(value => !value)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible && <path d="m3 3 18 18"/>}</svg></button></label>
        <div className="wander-auth__options">{mode === 'register' ? <label className="wander-auth__field"><FieldIcon password/><input aria-label="确认密码" placeholder="请再次输入密码" type={visible ? 'text' : 'password'} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required/></label> : <div className="wander-auth__remember"><label><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)}/>记住我</label><button type="button" onClick={() => setMessage('密码找回暂未开放。')}>忘记密码？</button></div>}</div>
        <button type="submit" className="wander-auth__submit" disabled={busy}>{busy ? '请稍候…' : mode === 'login' ? '登录' : '创建账号'}</button>
        <p className="wander-auth__message" role="status">{message}</p>
      </form>
      <div className="wander-auth__divider"><span/>或<span/></div>
      <div className="wander-auth__social">{(['微信', 'Google', 'GitHub'] as const).map(provider => <button type="button" key={provider} aria-label={`使用 ${provider} 登录`} onClick={() => socialLogin(provider)}>{provider === 'Google' ? <span className="wander-auth__google">G</span> : provider === '微信' ? <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.2 2.8C4.7 2.8 1 5.6 1 9.1c0 2 1.1 3.7 3 4.9l-.8 2.6L6 15.3c.8.2 1.6.4 2.5.4-.3-.7-.4-1.4-.4-2.1 0-3.8 3.6-6.8 8.1-6.8h.4c-1.2-2.4-4.1-4-7.4-4ZM6.4 8.6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm5.5 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/><path d="M23 13.6c0-2.9-3-5.2-6.8-5.2s-6.8 2.3-6.8 5.2 3 5.2 6.8 5.2c.7 0 1.4-.1 2.1-.3l2.4 1.2-.7-2.1c1.8-1 3-2.4 3-4Zm-9.2-.5a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7Zm4.8 0a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7Z"/></svg> : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.2 19.5v-2.2c-2.7.6-3.3-1.1-3.3-1.1-.4-1.1-1-1.4-1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.8.8.1-.6.4-1.1.7-1.3-2.2-.2-4.5-1.1-4.5-5a3.9 3.9 0 0 1 1-2.7c-.1-.2-.5-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c2-1.3 2.8-1 2.8-1 .6 1.4.2 2.5.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.3 4.8-4.5 5 .4.3.7.9.7 1.8v3A10 10 0 0 0 12 2Z"/></svg>}</button>)}</div>
    </div>
  </dialog>
}
