import longPaper from '../../assets/comment-paper-long.png'
import shortPaper from '../../assets/comment-paper-short.png'

export function NoteArtwork({ long = false, extraRows = 0 }: { long?: boolean; extraRows?: number }) {
  if (!long) return <img className="note-original-image" src={shortPaper} alt="" width={1536} height={1024} draggable={false} aria-hidden="true" />
  // CSS crops the original image at y=560 and y=1080. All slices retain the
  // original pixel scale. Only the blank centre paper can lengthen; decorations
  // above and below these cuts are always drawn at their original aspect ratio.
  const middleScale = (520 + extraRows * (94 / 1536 * 1024)) / 520
  return <div className="note-long-artwork" aria-hidden="true">
    <div className="note-image-slice note-image-slice--top"><img src={longPaper} alt="" width={1024} height={1536} draggable={false} /></div>
    <div className="note-image-middle"><div className="note-middle-source" style={{ transform: `scaleY(${middleScale})` }}><img src={longPaper} alt="" width={1024} height={1536} draggable={false} /></div></div>
    <div className="note-image-slice note-image-slice--bottom"><img src={longPaper} alt="" width={1024} height={1536} draggable={false} /></div>
  </div>
}
