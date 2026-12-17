import { HomePage } from './HomePage'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  return <HomePage initialAuth={mode}/>
}
