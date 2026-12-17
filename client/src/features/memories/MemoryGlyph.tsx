export function MemoryGlyph({ kind }: { kind: 'plane' | 'country' | 'city' | 'calendar' | 'photo' | 'star' | 'mountain' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" className={`memory-glyph memory-glyph--${kind}`} aria-hidden="true">
    {kind === 'plane' && <path d="m3 10 7 2-5 6 2 2 7-6 4 6 2-1-3-8 5-5c2-3-1-5-3-3l-6 5-8-3-2 2 6 4-6 1Z" />}
    {kind === 'country' && <><path d="M5 21V3m0 1c5-3 9 3 14 0v10c-5 3-9-3-14 0" /><path d="M3 21h6" /></>}
    {kind === 'city' && <><path d="M3 21h18M5 21V9l7-6 7 6v12M3 10h18M9 21v-5h6v5M9 12h.1m6 0h.1M12 5v3" /></>}
    {kind === 'calendar' && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 2v6m10-6v6M3 11h18M7 15h1m4 0h1m4 0h1m-11 3h1m4 0h1" /></>}
    {kind === 'photo' && <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8" cy="9" r="1.5" /><path d="m4 18 5-5 4 3 3-6 5 6" /></>}
    {kind === 'star' && <path d="m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1Z" />}
    {kind === 'mountain' && <><path d="m1 21 8-13 5 7 3-5 6 11H1Zm4-7 4-6 4 6-4-2-4 2Zm10-1 2-3 3 5-3-2-2 1" /><path d="M2 23h20" /></>}
  </svg>
}
