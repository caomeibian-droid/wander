import type { CSSProperties } from 'react'
import { useState } from 'react'
import './snowfall.css'

type SnowStyle = CSSProperties & Record<`--snow-${string}`, string>

// A seeded distribution stays stable across renders and avoids synchronized flakes.
function createFlakes() {
  let seed = 72631
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  return Array.from({ length: 46 }, (_, index) => {
    const depth = index < 24 ? 'far' : index < 41 ? 'middle' : 'near'
    const size = depth === 'far' ? 1 + random() : depth === 'middle' ? 2 + random() * 2 : 4 + random() * 2
    const duration = depth === 'far' ? 13 + random() * 3 : depth === 'middle' ? 10 + random() * 4 : 8 + random() * 3
    return { depth, style: {
      '--snow-x': `${random() * 100}%`,
      '--snow-size': `${size.toFixed(2)}px`,
      '--snow-opacity': (depth === 'far' ? .16 + random() * .16 : depth === 'middle' ? .25 + random() * .2 : .28 + random() * .18).toFixed(2),
      '--snow-duration': `${duration.toFixed(2)}s`,
      '--snow-delay': `${(-random() * duration).toFixed(2)}s`,
      '--snow-drift': `${(random() * 44 - 22).toFixed(1)}px`,
      '--snow-sway': `${(random() * 16 - 8).toFixed(1)}px`,
    } satisfies SnowStyle }
  })
}

const flakes = createFlakes()

function foregroundStyle(initial = false): SnowStyle {
  const duration = 6 + Math.random() * 4
  return {
    '--snow-x': `${5 + Math.random() * 90}%`,
    '--snow-size': `${5 + Math.random() * 4}px`,
    '--snow-opacity': `${.25 + Math.random() * .25}`,
    '--snow-duration': `${duration}s`,
    '--snow-delay': `${initial ? -Math.random() * duration : 0}s`,
    '--snow-drift': `${Math.random() * 150 - 75}px`,
    '--snow-sway': `${Math.random() * 40 - 20}px`,
    '--snow-blur': `${1 + Math.random() * 1.5}px`,
    '--snow-scale': `${.9 + Math.random() * .3}`,
  }
}

function ForegroundSnow() {
  const [particles, setParticles] = useState(() => Array.from({ length: 4 }, () => foregroundStyle(true)))
  return <div className="snow-foreground" aria-hidden="true">{particles.map((style, index) => <span className="snow-foreground__flake" key={index} style={style} onAnimationIteration={event => {
    if (event.target !== event.currentTarget) return
    setParticles(current => current.map((particle, position) => position === index ? foregroundStyle() : particle))
  }}><i /></span>)}</div>
}

export function SnowfallLayer() {
  return <><div className="home-snow" aria-hidden="true">{flakes.map((flake, index) => <span key={index} className={`home-snow__flake home-snow__flake--${flake.depth}`} style={flake.style as SnowStyle}><i /></span>)}</div><ForegroundSnow /></>
}

