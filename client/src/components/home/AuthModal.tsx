import { useEffect, useRef, useState, type FormEvent } from 'react'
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
    return () => { if (closeTimer.current) clearTimeout(closeTimer.current) }
  }, [open])

  function close() {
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
    </div>
  </dialog>
}
