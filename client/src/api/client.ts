import { useAuth } from '../store/auth'
const localHost = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
export const BASE = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || (localHost ? 'http://localhost:18080/api' : '/api')
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message) }
}
interface Envelope<T> { success: boolean; data: T; error: string | null }
export async function request<T>(path: string, options: RequestInit = {}, onResponse?: (response: Response) => void): Promise<T> {
  const token = useAuth.getState().token
  let response: Response
  try { response = await fetch(`${BASE}${path}`, { ...options, headers: { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } }) }
  catch { throw new Error('无法连接服务器，请稍后重试。') }
  const body = await response.json().catch(() => null) as Envelope<T> | null
  if (!response.ok || !body?.success) { if (response.status === 401 && !path.startsWith('/auth/')) useAuth.getState().logout(); throw new ApiError(body?.error || (response.status === 413 ? '请求内容超过大小限制。' : '请求失败'), response.status) }
  onResponse?.(response)
  return body.data
}
