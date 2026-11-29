const intFmt = new Intl.NumberFormat('tr-TR')
const dec1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })
const dec2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })

export function fmtInt(n: number | undefined | null): string {
  return n === undefined || n === null || Number.isNaN(n) ? '—' : intFmt.format(n)
}

/** 524288 → "512K", 14981980 → "14,98M" (bağlam pencereleri 1024 tabanlı yazılır). */
export function fmtTokens(n: number | undefined | null, binary = false): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—'
  const k = binary ? 1024 : 1000
  if (n >= k * k) return `${dec2.format(n / (k * k))}M`
  if (n >= k) return `${dec1.format(n / k)}K`
  return intFmt.format(n)
}

export function fmtSeconds(ms: number | undefined): string {
  if (ms === undefined) return '—'
  return ms < 1000 ? `${intFmt.format(Math.round(ms))} ms` : `${dec1.format(ms / 1000)} sn`
}

export function fmtCredits(value: string | undefined): string {
  if (value === undefined) return '—'
  const n = Number(value)
  return Number.isNaN(n) ? value : dec2.format(n)
}

export function fmtClock(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}

export function fmtDate(iso: string | undefined | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
}

export function fmtRelative(ts: number, now = Date.now()): string {
  const min = Math.round((now - ts) / 60000)
  if (min < 1) return 'şimdi'
  if (min < 60) return `${min} dk önce`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} sa önce`
  return new Date(ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

/**
 * Çalışan model, istenenden gerçekten farklıysa döner. EVREN başlıkta sağlayıcı önekiyle yazar
 * ("deepseek/deepseek-v4.1-flash"); yalnız önek farkı gösterilmez, "auto" yönlendirmesi gösterilir.
 */
export function distinctRoute(model: string, routed: string | undefined): string | undefined {
  if (!routed) return undefined
  return routed.split('/').pop() === model ? undefined : routed
}

/** 1536 → "2 KB", 5_400_000 → "5,1 MB". */
export function fmtBytes(n: number): string {
  if (n < 1024) return `${intFmt.format(n)} B`
  if (n < 1024 * 1024) return `${intFmt.format(Math.round(n / 1024))} KB`
  return `${dec1.format(n / (1024 * 1024))} MB`
}

/** Ücretsiz dönem bitişi: "1 Aralık tarihine kadar" (ay adına ek getirmeden). */
export function fmtUntil(iso: string): string {
  return `${fmtDate(iso)} tarihine kadar`
}
