export const IMAGE_LIMIT = 3
const MAX_ORIGINAL = 25 * 1024 * 1024
const MAX_COMPRESSED = 512 * 1024

export async function compressImage(file: Blob): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type) || file.size > MAX_ORIGINAL) {
    throw new Error('请选择 25 MiB 以内的 JPG、PNG、WebP、AVIF 或 GIF 图片。')
  }
  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('浏览器无法处理这张图片。')
    context.fillStyle = '#fffdf8'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [.84, .7, .56, .42]) {
      const result = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (result && result.size <= MAX_COMPRESSED) return result
    }
    throw new Error('这张图片压缩后仍超过 512 KiB，请换一张。')
  } finally { URL.revokeObjectURL(url) }
}
