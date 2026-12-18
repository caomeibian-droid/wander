import { useEffect, useMemo, useState } from 'react'
import { MemoryShell } from '../features/memories/MemoryShell'
import { MemoryIntro } from '../features/memories/MemoryIntro'
import { MemoryCard } from '../features/memories/MemoryCard'
import { MemorySidebar } from '../features/memories/MemorySidebar'
import { MemoryEditor } from '../features/memories/MemoryEditor'
import { MemoryGlyph } from '../features/memories/MemoryGlyph'
import { memoryService, replaceMemory, type MemoryInput, type TravelMemory } from '../features/memories/model'

export function MemoriesPage() {
  const [memories, setMemories] = useState<TravelMemory[]>([]), [loading, setLoading] = useState(true)
  const [error, setError] = useState(''), [query, setQuery] = useState(''), [creating, setCreating] = useState(false), [busyFavorite, setBusyFavorite] = useState(false)
  const [reload, setReload] = useState(0)
  useEffect(() => { let active = true; setLoading(true); setError(''); memoryService.list().then(entries => { if (active) setMemories(entries) }).catch(e => { if (active) setError(e instanceof Error ? e.message : '回忆加载失败') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [reload])
  const grouped = useMemo(() => {
    const term = query.trim().toLocaleLowerCase(), groups = new Map<string, TravelMemory[]>()
    const sorted = [...memories].sort((a, b) => b.startDate.localeCompare(a.startDate) || b.createdAt.localeCompare(a.createdAt))
    for (const memory of sorted) {
      if (term && !`${memory.title} ${memory.destination} ${memory.country || ''} ${memory.reflection}`.toLocaleLowerCase().includes(term)) continue
      const year = memory.startDate.slice(0, 4); if (!groups.has(year)) groups.set(year, []); groups.get(year)!.push(memory)
    }
    return [...groups.entries()]
  }, [memories, query])
  async function create(input: MemoryInput) { const entry = await memoryService.create(input); setMemories(current => replaceMemory(current, entry)); setCreating(false) }
  async function favorite(memory: TravelMemory) { setBusyFavorite(true); setError(''); try { const updated = await memoryService.favorite(memory.id, !memory.favorite); setMemories(current => replaceMemory(current, updated)) } catch (e) { setError(e instanceof Error ? e.message : '喜欢的瞬间保存失败') } finally { setBusyFavorite(false) } }
  return <MemoryShell search={query} onSearch={setQuery}>
    <MemoryIntro memories={memories} loading={loading || (!!error && !memories.length)} onCreate={() => setCreating(true)} />
    {error && <div className="memories-error" role="alert">{error}<button className="memory-text-button" onClick={() => setReload(value => value + 1)}>重新加载</button></div>}
    <div className="memories-columns"><MemorySidebar memories={memories} loading={loading} error={!!error && !memories.length} /><section className="memories-timeline" aria-label="按年份排列的旅行回忆">
      {loading ? <p className="memory-empty" role="status">正在翻开你的旅行回忆…</p> : grouped.length ? grouped.map(([year, entries]) => <section className="memory-year" key={year} aria-label={`${year}年的旅行回忆`}><h2>{year}</h2><div>{entries.map(memory => <MemoryCard key={memory.id} memory={memory} busy={busyFavorite} onFavorite={favorite} />)}</div></section>) : <div className="memory-empty"><MemoryGlyph kind="photo" /><h2>{query ? '还没有找到这段回忆' : '把走过的远方，留在这里'}</h2><p>{query ? '试试城市、国家或回忆里的关键词。' : '一张照片，几句话，把值得回头看的瞬间慢慢收好。'}</p>{!query && <button className="memory-secondary-button" onClick={() => setCreating(true)}>记录第一段回忆</button>}</div>}
    </section></div>
    <MemoryEditor open={creating} onSave={create} onClose={() => setCreating(false)} />
  </MemoryShell>
}
