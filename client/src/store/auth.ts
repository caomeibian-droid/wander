import { create } from 'zustand'
import type { AuthResult, User } from '../types'
interface AuthState { token: string | null; user: User | null; login: (result: AuthResult, remember?: boolean) => void; updateUser: (user: User, token: string) => void; logout: () => void }
function stored(): AuthResult | null { try { return JSON.parse(localStorage.getItem('wander-auth') || sessionStorage.getItem('wander-auth') || 'null') as AuthResult | null } catch { return null } }
const initial = stored()
export const useAuth = create<AuthState>((set, get) => ({ token: initial?.token ?? null, user: initial?.user ?? null, login: (result, remember = true) => { localStorage.removeItem('wander-auth'); sessionStorage.removeItem('wander-auth'); (remember ? localStorage : sessionStorage).setItem('wander-auth', JSON.stringify(result)); set(result) }, updateUser: (user, token) => {
  const current = get()
  if (current.token !== token || current.user?.id !== user.id) return
  const storage = localStorage.getItem('wander-auth') ? localStorage : sessionStorage
  storage.setItem('wander-auth', JSON.stringify({ token, user }))
  set({ user })
 }, logout: () => { localStorage.removeItem('wander-auth'); sessionStorage.removeItem('wander-auth'); set({ token: null, user: null }) } }))
