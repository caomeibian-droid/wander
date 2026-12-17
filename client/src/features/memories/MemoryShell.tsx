import { KoobooDecor } from '../../components/home/KoobooDecor'
import { useState, type ReactNode } from 'react'
import { AuthModal } from '../../components/home/AuthModal'
import { TripsHeader } from '../../components/trips/TripsHeader'
import '../../pages/kooboo.css'
import '../../pages/trips.css'
import './memories.css'

export function MemoryShell({ children, search = '', onSearch = () => undefined }: { children: ReactNode; search?: string; onSearch?: (value: string) => void }) {
  const [account, setAccount] = useState(false)
  return <div className="kooboo-home trips-journal memories-journal"><AuthModal open={account} onClose={() => setAccount(false)} /><div className="wb-canvas"><div className="wb-sheet"><KoobooDecor /><TripsHeader active="memories" searchLabel="搜索回忆" search={search} onSearch={onSearch} onAccount={() => setAccount(true)} /><div className="trips-journal__content">{children}</div></div></div></div>
}
