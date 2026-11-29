import type { ChatMessage, EvrenModel } from './types'

// Maliyet: gerçek tahsilat her yanıtın usage.evren.credits_charged_cr alanından gelir.
// Göndermeden önceki tahmin /v1/models fiyatlarından hesaplanır. API fiyat birimini belirtmiyor
// (token başına mı, bin ya da milyon token başına mı); ilk ücretli yanıtta gerçek tahsilatla
// karşılaştırılarak ölçek öğrenilir (calibrateScale) ve saklanır.

const SCALE_KEY = 'evren-pg:price-scale'
const SPEND_KEY = 'evren-pg:spend'
const SCALES = [1, 1e-3, 1e-6]

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // depolama kapalı
  }
}

export function loadPriceScale(): number {
  const n = Number(safeGet(SCALE_KEY))
  return Number.isFinite(n) && n > 0 ? n : 1
}

export function savePriceScale(scale: number): void {
  safeSet(SCALE_KEY, String(scale))
}

export interface PriceInfo {
  prompt: number
  completion: number
  /** free_until gelecekteyse ya da fiyatlar sıfırsa true. */
  free: boolean
  freeUntil: string | null
}

export function priceInfo(model: EvrenModel | undefined, now = Date.now()): PriceInfo {
  const p = model?.pricing
  const prompt = p?.prompt_token_price ?? 0
  const completion = p?.completion_token_price ?? 0
  const freeUntil = p?.free_until ?? null
  const freeByDate = freeUntil ? new Date(freeUntil).getTime() > now : false
  return { prompt, completion, freeUntil, free: freeByDate || (prompt === 0 && completion === 0) }
}

export interface CostEstimate {
  /** Yalnız girdi: yanıt hiç üretilmese ödenecek alt sınır. */
  min: number
  /** Girdi + çıktı sınırının tamamı: üst sınır. */
  max: number
}

/** Göndermeden önce tahmin; model ücretsizse null. */
export function estimateCost(model: EvrenModel | undefined, promptTokens: number, maxCompletion: number, scale = 1, now = Date.now()): CostEstimate | null {
  const info = priceInfo(model, now)
  if (info.free) return null
  const min = promptTokens * info.prompt * scale
  return { min, max: min + maxCompletion * info.completion * scale }
}

/**
 * Gerçek tahsilattan fiyat ölçeğini çıkarır. Nominal maliyet (token × listelenen fiyat) ile
 * tahsilatın oranına log ölçeğinde en yakın aday (1, 1e-3, 1e-6) seçilir.
 */
export function calibrateScale(charged: number, promptTokens: number, completionTokens: number, model: EvrenModel | undefined): number | null {
  const info = priceInfo(model)
  const nominal = promptTokens * info.prompt + completionTokens * info.completion
  if (!(charged > 0) || !(nominal > 0)) return null
  const ratio = charged / nominal
  let best = SCALES[0]
  for (const s of SCALES) if (Math.abs(Math.log10(ratio / s)) < Math.abs(Math.log10(ratio / best))) best = s
  return Math.abs(Math.log10(ratio / best)) < 1 ? best : ratio
}

/**
 * Tahsilatın fiyatlandırıldığı katalog modeli. "auto" isteğinde fiyat çalışan modelindir; EVREN onu
 * dağıtım adıyla yazar ("zai/glm-5.3-fp8"), katalogdaki en uzun önek eşleşmesi ("glm-5.3") alınır.
 * Eşleşme yoksa undefined: yanlış fiyatla ölçek öğrenilmesin.
 */
export function pricedModel(models: EvrenModel[], requested: EvrenModel | undefined, routed: string | undefined): EvrenModel | undefined {
  if (requested && requested.id !== 'auto') return requested
  const tail = routed?.split('/').pop()
  if (!tail) return undefined
  return models.filter((m) => m.id !== 'auto' && tail.startsWith(m.id)).sort((a, b) => b.id.length - a.id.length)[0]
}

export function messageCost(m: ChatMessage): number {
  const n = Number(m.stats?.creditsCharged ?? 0)
  return Number.isFinite(n) ? n : 0
}

export function chatCost(messages: ChatMessage[]): number {
  return messages.reduce((sum, m) => sum + messageCost(m), 0)
}

function todayKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** Bu tarayıcıda gün gün harcanan kredi (yalnız gösterim için; asıl bakiye EVREN'den gelir). */
export function addSpend(cr: number, now = new Date()): void {
  if (!(cr > 0)) return
  let ledger: Record<string, number> = {}
  try {
    ledger = JSON.parse(safeGet(SPEND_KEY) ?? '{}') as Record<string, number>
  } catch {
    ledger = {}
  }
  const key = todayKey(now)
  ledger[key] = (ledger[key] ?? 0) + cr
  // Son 60 gün yeter.
  const keep = Object.keys(ledger).sort().slice(-60)
  safeSet(SPEND_KEY, JSON.stringify(Object.fromEntries(keep.map((k) => [k, ledger[k]]))))
}

export function spentToday(now = new Date()): number {
  try {
    const ledger = JSON.parse(safeGet(SPEND_KEY) ?? '{}') as Record<string, number>
    return ledger[todayKey(now)] ?? 0
  } catch {
    return 0
  }
}

const crFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 4 })

export function fmtCR(n: number): string {
  if (n === 0) return '0 CR'
  if (n > 0 && n < 0.0001) return '< 0,0001 CR'
  return `${crFmt.format(n)} CR`
}
