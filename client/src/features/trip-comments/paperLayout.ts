/** Source-pixel coordinates measured from the supplied, unmodified PNGs. */
export const SHORT_BASELINES = [371.8, 462.74, 556.79, 653.26]
export const RULE_STEP = 94 / 1536
export const LONG_FIRST_BASELINE = 612 / 1024
export const LONG_BASE_ROWS = 8
export const MAX_OPEN_ROWS = 12

export function wrapPaperText(content: string, width: number, font: string, firstWidth = width): string[] {
  const context = document.createElement('canvas').getContext('2d')
  if (!context || width <= 0) return [content]
  context.font = font
  const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
  const lines: string[] = []
  for (const paragraph of content.replace(/\r\n?/g, '\n').split('\n')) {
    let line = ''
    for (const { segment } of segmenter.segment(paragraph.replace(/\t/g, '  '))) {
      if (line && context.measureText(line + segment).width > (lines.length === 0 ? firstWidth : width)) { lines.push(line); line = '' }
      line += segment
    }
    lines.push(line)
  }
  return lines
}
