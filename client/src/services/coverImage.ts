import { compressImage } from '../features/community/images'

export async function prepareCoverImage(file: File): Promise<string> {
  // Some Android pickers return a generic MIME type for camera JPEGs.
  let source: Blob = file
  if (file.type !== 'image/jpeg' && file.size <= 25 * 1024 * 1024) {
    const header = new Uint8Array(await file.slice(0, 3).arrayBuffer())
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      source = file.slice(0, file.size, 'image/jpeg')
    }
  }
  const compressed = await compressImage(source)
  const encoded = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject()
    reader.onerror = reject
    reader.readAsDataURL(compressed)
  })
  return encoded
}
