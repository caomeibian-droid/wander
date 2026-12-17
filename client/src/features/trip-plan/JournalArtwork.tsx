export function TicketIcon({ kind }: { kind: 'calendar' | 'plane' | 'wallet' }) {
  return <svg className="journal-ticket-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind === 'calendar' ? <><rect x="4" y="6" width="20" height="19" rx="2"/><path d="M4 11h20M9 3v6M19 3v6M9 15h1m4 0h1m4 0h1M9 20h1m4 0h1m4 0h1"/></> : kind === 'plane' ? <path d="m3 10 8 3 9-9c2-2 5-2 4 1l-8 10 3 8-3 2-5-7-5 3-2-2 3-5-6-3z"/> : <><path d="M5 8 21 4v5M4 9h19a1 1 0 0 1 1 1v14H4z"/><path d="M18 14h6v6h-6zM20 17h.1M8 7V5h8v2"/></>}</svg>
}

function Snowflake({ className }: { className: string }) {
  return <svg className={className} viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="M20 3v34M5 11l30 18M5 29l30-18M15 7l5 5 5-5M15 33l5-5 5 5M7 17l7-1-2-7M33 23l-7 1 2 7M12 31l2-7-7-1M28 9l-2 7 7 1"/></svg>
}

export function JournalArtwork() {
  return <div className="journal-artwork" aria-hidden="true"><Snowflake className="journal-flake journal-flake--one"/><Snowflake className="journal-flake journal-flake--two"/><Snowflake className="journal-flake journal-flake--three"/>
    <svg className="journal-postmark" viewBox="0 0 150 120" fill="none" stroke="currentColor" strokeWidth=".9"><circle cx="85" cy="55" r="43"/><circle cx="85" cy="55" r="36" strokeDasharray="2 3"/><circle cx="85" cy="55" r="29"/><path d="M5 69q13-8 26 0t26 0t26 0M3 77q13-8 26 0t26 0t26 0M1 85q13-8 26 0t26 0t26 0M76 37l18 27-12-4-5 8-1-17-12-6 12-1zM67 26h30M78 83h15"/></svg>
    <svg className="journal-mountains" viewBox="0 0 220 95" fill="none" stroke="currentColor" strokeWidth=".85" strokeLinejoin="round" strokeLinecap="round"><path d="m4 78 43-36 18 10 38-43 54 50 15-13 43 34M17 77l30-28 13 12 43-45 48 49 21-13 32 28M68 66l35-50-5 32 14-10 23 32M34 59l13-10-5 17M119 35l9 24 7-3M8 85q35-5 57 0t55 0 85 0M162 85V49m-12 20 12-20 11 20m-25 5 14-18 15 18m-30 5 15-17 17 17M187 87V38m-9 17 9-17 10 17m-22 9 12-19 14 19m-28 9 14-20 16 20m-31 6 15-17 18 17"/><path d="m24 90 35-2m19 3 46-3m17 3 57-2" opacity=".5"/></svg>
  </div>
}

export function DestinationStamp({ destination, date }: { destination: string; date: string }) {
  return <span className="book-postage" aria-hidden="true"><span>{destination}</span><svg viewBox="0 0 70 42" fill="none" stroke="currentColor" strokeWidth=".8"><path d="m3 35 17-18 11 8L43 7l23 28M9 35l11-13 11 8 12-18 16 23M39 18l4-6 5 9M4 38h61"/><circle cx="14" cy="8" r="4"/></svg><small>{date}</small></span>
}
