import { useEffect, useRef, useState, type FormEvent } from 'react'
import { avatarSource, profileService } from '../../services/profile'
import { useAuth } from '../../store/auth'
import type { User } from '../../types'
import './auth-modal.css'
import './account.css'

function AvatarImage({src}: {src: string | null}) {
  const [failed, setFailed] = useState(false)
  return src && !failed
    ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="9.1" r="3.4"/><path d="M5.8 19.3c.9-3.2 3.3-5 6.2-5s5.3 1.8 6.2 5"/></svg>
}

async function prepareAvatar(file: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error('请选择 10 MiB 以内的 JPG、PNG 或 WebP 图片。')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const context = canvas.getContext('2d')
    if (!context) throw new Error('浏览器无法处理这张图片。')
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    context.fillStyle = '#fffdf8'
    context.fillRect(0, 0, 256, 256)
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(value => value ? resolve(value) : reject(new Error('无法生成头像。')), 'image/jpeg', .88)
    })
  } finally { URL.revokeObjectURL(url) }
}

function ProfileDialog({user,token,onClose}: {user: User; token: string; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [nickname, setNickname] = useState(user.nickname)
  const [avatar, setAvatar] = useState<Blob | null>(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const updateUser = useAuth(state => state.updateUser)
  const logout = useAuth(state => state.logout)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    profileService.get(controller.signal).then(next => {
      if (!controller.signal.aborted) {
        updateUser(next, token)
        setNickname(next.nickname)
      }
    }).catch(error => {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : '无法读取账号资料。')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [token, updateUser])
  useEffect(() => {
    if (!avatar) return
    const url = URL.createObjectURL(avatar)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatar])

  async function choose(file?: File) {
    if (!file) return
    setBusy(true); setError(''); setStatus('')
    try { setAvatar(await prepareAvatar(file)) }
    catch (error) { setError(error instanceof Error ? error.message : '无法读取头像。') }
    finally { setBusy(false) }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const name = nickname.trim()
    if (!name || name.includes('@') || Array.from(name).length > 40) {
      setError('请填写 1–40 字的昵称，勿使用邮箱。')
      return
    }
    setBusy(true); setError(''); setStatus('')
    try {
      const next = await profileService.save(name, avatar)
      updateUser(next, token)
      setNickname(next.nickname); setAvatar(null); setStatus('资料已保存。')
    } catch (error) {
      setError(error instanceof Error ? error.message : '保存失败，请重试。')
    } finally { setBusy(false) }
  }

  const image = avatar ? preview : avatarSource(user.avatarUrl)
  return <dialog ref={dialog} className="wander-auth wander-profile" aria-labelledby="profile-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
    onClick={event => { if (!busy && event.target === event.currentTarget) onClose() }}>
    <div className="wander-auth__paper">
      <button className="wander-auth__close" type="button" aria-label="关闭账号资料" disabled={busy} onClick={onClose}>×</button>
      <h2 id="profile-title">我的账号</h2>
      <form onSubmit={save}>
        <div className="wander-profile__photo"><AvatarImage key={image} src={image}/></div>
        <label className="wander-profile__upload">上传头像<input type="file" accept="image/jpeg,image/png,image/webp"
          aria-label="上传头像" disabled={loading || busy} onChange={event => {
            void choose(event.target.files?.[0]); event.target.value = ''
          }} /></label>
        <label className="wander-profile__nickname">昵称<input value={nickname} required maxLength={80} disabled={loading || busy}
          onChange={event => { setNickname(event.target.value); setStatus('') }} /></label>
        {error && <p role="alert" className="wander-profile__error">{error}</p>}
        {status && <p role="status">{status}</p>}
        <button className="wander-auth__submit" type="submit" disabled={loading || busy}>保存资料</button>
        <button className="wander-profile__logout" type="button" disabled={busy} onClick={() => { onClose(); logout() }}>退出登录</button>
      </form>
    </div>
  </dialog>
}

export function AccountButton({onLogin}: {onLogin: () => void}) {
  const user = useAuth(state => state.user)
  const token = useAuth(state => state.token)
  const [open, setOpen] = useState(false)
  const src = avatarSource(user?.avatarUrl ?? null)
  return <>
    <button type="button" className="avatar wander-account-button" aria-label={user ? '我的账号' : '登录或注册'}
      onClick={() => user && token ? setOpen(true) : onLogin()}>
      <AvatarImage key={src} src={src}/>
    </button>
    {open && user && token && <ProfileDialog key={token} user={user} token={token} onClose={() => setOpen(false)}/>}
  </>
}
