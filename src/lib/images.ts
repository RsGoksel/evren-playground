// Görselleri modele göndermeden önce hazırlar: çok büyükse tarayıcıda küçültür.
// Küçük PNG/JPEG/WebP olduğu gibi gönderilir; yeniden kodlama ince yazıları (ör. Arapça hareke) bozabilir.

export const MAX_SIDE = 2048
export const MAX_BYTES = 4 * 1024 * 1024
const MAX_INPUT_BYTES = 25 * 1024 * 1024
const PASSTHROUGH = new Set(['image/png', 'image/jpeg', 'image/webp'])

/** Uzun kenarı maxSide'ı aşan görsel için hedef boyut; aşmıyorsa null. */
export function scaledSize(width: number, height: number, maxSide = MAX_SIDE): { width: number; height: number } | null {
  const longest = Math.max(width, height)
  if (longest <= maxSide) return null
  const ratio = maxSide / longest
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) }
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Görsel okunamadı.'))
    reader.readAsDataURL(blob)
  })
}

export async function prepareImage(file: File): Promise<string> {
  if (file.size > MAX_INPUT_BYTES) throw new Error(`${file.name} 25 MB'tan büyük.`)
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} okunamadı; PNG, JPEG ya da WebP deneyin.`)
  })
  try {
    const target = scaledSize(bitmap.width, bitmap.height)
    if (!target && file.size <= MAX_BYTES && PASSTHROUGH.has(file.type)) return await readAsDataUrl(file)
    const { width, height } = target ?? { width: bitmap.width, height: bitmap.height }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Görsel işlenemedi.')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    // Saydamlık yoksa JPEG çok daha küçük; PNG yalnız küçük kaldığında tercih edilir.
    const png = canvas.toDataURL('image/png')
    return png.length * 0.75 <= MAX_BYTES ? png : canvas.toDataURL('image/jpeg', 0.9)
  } finally {
    bitmap.close()
  }
}
