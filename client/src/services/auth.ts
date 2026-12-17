import { request } from '../api/client'
import type { AuthResult } from '../types'
export const authService = { register: (email: string, password: string, nickname: string) => request<AuthResult>('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, nickname }) }), login: (email: string, password: string) => request<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }) }
