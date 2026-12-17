export function DayDetails({ notes }: { notes: string }) {
  const stops = notes.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const match = line.match(/^(?:[-•○□]\s*)?([0-2]?\d[:：][0-5]\d)(?:\s+|[\u3000—–-]+)?(.*)$/)
    return match ? { time: match[1].replace('：', ':'), title: match[2] } : { time: '', title: line.replace(/^[-•○□]\s*/, '') }
  })
  return stops.length ? <ol className="day-stops">{stops.map((stop, index) => <li key={index}>{stop.time && <time>{stop.time}</time>}<span>{stop.title}</span></li>)}</ol> : <p className="day-stops-empty">今天想去哪里？写下几个地点或小小的打算。</p>
}
