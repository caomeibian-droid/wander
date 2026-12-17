import { useLayoutEffect, useMemo, useState, type RefObject } from 'react'
import { wrapPaperText } from './paperLayout'

export function usePaperText(root: RefObject<HTMLElement | null>, content: string) {
  const [measure, setMeasure] = useState({ width: 420, font: '14px serif' })
  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    let active = true
    const update = () => {
      if (!active) return
      const font = `400 14px ${getComputedStyle(element).getPropertyValue('--zh-serif') || 'serif'}`
      const width = element.clientWidth
      setMeasure(current => current.width === width && current.font === font ? current : { width, font })
    }
    update()
    const observer = new ResizeObserver(update); observer.observe(element)
    document.fonts.ready.then(update); document.fonts.addEventListener('loadingdone', update)
    return () => { active = false; observer.disconnect(); document.fonts.removeEventListener('loadingdone', update) }
  }, [root])
  // The cat reaches into the first ruled row, so only that row starts at x≈492.
  const shortLines = useMemo(() => wrapPaperText(content, measure.width * .60, measure.font, measure.width * .44), [content, measure])
  const longLines = useMemo(() => wrapPaperText(content, measure.width * .70, measure.font), [content, measure])
  return { shortLines, longLines }
}
