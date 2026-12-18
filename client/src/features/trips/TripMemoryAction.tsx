import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { request } from '../../api/client'

type TripMemory = { memoryId: string | null }

export function TripMemoryAction({ tripId }: { tripId: number }) {
  const [memoryId, setMemoryId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const path = `/trips/${tripId}/memory`

  useEffect(() => {
    let active = true
    void request<TripMemory>(path).then(result => {
      if (active) setMemoryId(result.memoryId)
    }).catch(error => {
      if (active) setError(error.message)
    })
    return () => { active = false }
  }, [path])

  async function openMemory() {
    setBusy(true)
    setError('')
    try {
      const id = memoryId ?? (await request<TripMemory>(path, { method: 'POST' })).memoryId
      if (!id) throw new Error('暂时无法打开旅行回忆。')
      navigate(`/memories/${id}`)
    } catch (error) {
      setError(error instanceof Error ? error.message : '生成旅行回忆失败。')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button type="button" disabled={busy} onClick={() => void openMemory()}>
      {memoryId ? '查看旅行回忆' : '生成旅行回忆'}
    </button>
    {error && <span className="error" role="alert">{error}</span>}
  </>
}
