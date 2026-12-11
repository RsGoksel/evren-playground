/** Sohbet listesinin anahtarı (uygulamanın storage.ts'i ile aynı). */
export const CHATS_KEY = 'evren-pg:chats'

interface StoredChat {
  id: string
  updatedAt?: number
}

function parseList(raw: string | null | undefined): StoredChat[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((c): c is StoredChat => typeof c?.id === 'string') : []
  } catch {
    return []
  }
}

/**
 * Birden çok Playground sekmesi aynı sohbet listesine yazar. Her sekme kendi listesinin tamamını gönderir;
 * düz üzerine yazmak, öbür sekmede o arada açılan sohbetleri siler. Bu yüzden üç yollu birleştirilir:
 * - before: bu sekmenin bir önceki gönderimi (ya da açılırken aldığı liste). Orada olup next'te olmayan silinmiştir.
 * - stored: kalıcı depodaki güncel liste. Bu sekmenin hiç görmediği sohbetler öbür sekmelerden gelmiştir; korunur.
 * Aynı sohbet iki yerde değiştiyse updatedAt'i daha yeni olan kalır.
 */
export function mergeChats(stored: string | undefined, before: string | null | undefined, next: string): string {
  const mine = parseList(next)
  const all = parseList(stored)
  const mineIds = new Set(mine.map((c) => c.id))
  const seen = new Set(parseList(before).map((c) => c.id))
  const byId = new Map(all.map((c) => [c.id, c]))
  const merged = mine.map((c) => {
    const other = byId.get(c.id)
    return other && (other.updatedAt ?? 0) > (c.updatedAt ?? 0) ? other : c
  })
  const others = all.filter((c) => !mineIds.has(c.id) && !seen.has(c.id))
  return JSON.stringify([...others, ...merged])
}
