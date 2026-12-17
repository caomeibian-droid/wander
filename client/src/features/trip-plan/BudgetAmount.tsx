import { useState } from 'react'

export function BudgetAmount({ category, amount, onChange, readOnly = false }: { readOnly?: boolean; category: string; amount: number; onChange: (value: number) => void }) {
  const [editing, setEditing] = useState(false)
  return editing ? <input autoFocus aria-label={`${category}预算`} type="number" min={0} max={999999999} step="500" value={amount} onChange={event => onChange(Math.min(999999999, Math.max(0, Number(event.target.value))))} onBlur={() => setEditing(false)} onKeyDown={event => { if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); setEditing(false) } }}/> : <button disabled={readOnly} type="button" className="book-budget-amount" aria-label={`编辑${category}预算，当前${amount}元`} onClick={() => setEditing(true)}>¥{amount.toLocaleString('zh-CN')}</button>
}
