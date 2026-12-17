import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
export function Protected({ children }: { children: ReactNode }) { const token = useAuth(s => s.token); return token ? children : <Navigate to="/login" replace /> }
