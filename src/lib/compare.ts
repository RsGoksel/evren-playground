// Karşılaştırma görünümünün saf yardımcıları: zaman ekseni, en iyi değerler ve eşzamanlılık sırası.

export interface Axis {
  /** Eksenin sağ ucu (ms). */
  max: number
  ticks: number[]
}

/** Paylaşılan zaman ekseni: 1, 2, 5 × 10ⁿ adımlarla, en az 1 saniye. */
export function timeAxis(maxMs: number, target = 4): Axis {
  const span = Math.max(maxMs, 1000)
  const raw = span / target
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow
  const max = Math.ceil(span / step) * step
  const ticks: number[] = []
  for (let t = 0; t <= max + step / 2; t += step) ticks.push(Math.round(t))
  return { max, ticks }
}

/**
 * En iyi değerin sıraları. Karşılaştırılacak en az iki değer yoksa ya da herkes eşitse
 * (ör. hepsi ücretsiz) boş döner; %1 içindeki eşitlikler birlikte işaretlenir.
 */
export function bestIndexes(values: (number | undefined)[], better: 'low' | 'high'): Set<number> {
  const known = values.flatMap((v, i) => (v !== undefined && Number.isFinite(v) ? [[v, i] as const] : []))
  if (known.length < 2) return new Set()
  const nums = known.map(([v]) => v)
  const target = better === 'low' ? Math.min(...nums) : Math.max(...nums)
  const tolerance = Math.abs(target) * 0.01
  const winners = known.filter(([v]) => Math.abs(v - target) <= tolerance)
  if (winners.length === known.length) return new Set()
  return new Set(winners.map(([, i]) => i))
}

export interface Limiter {
  /** fn sırası gelince çalışır; bitince (başarılı ya da değil) yeri bir sonrakine açılır. */
  run<T>(model: string, fn: () => Promise<T>): Promise<T>
}

/** Toplamda `total`, aynı modelde `perModel` eşzamanlı istek. Sıradakiler eklenme sırasıyla başlar. */
export function createLimiter(total: number, perModel: number): Limiter {
  let running = 0
  const byModel = new Map<string, number>()
  const queue: { model: string; start: () => void }[] = []
  const free = (model: string) => running < total && (byModel.get(model) ?? 0) < perModel

  const pump = () => {
    for (let i = 0; i < queue.length; ) {
      const item = queue[i]
      if (!free(item.model)) {
        i++
        continue
      }
      queue.splice(i, 1)
      running++
      byModel.set(item.model, (byModel.get(item.model) ?? 0) + 1)
      item.start()
    }
  }

  return {
    run<T>(model: string, fn: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        queue.push({
          model,
          start: () => {
            const done = () => {
              running--
              byModel.set(model, (byModel.get(model) ?? 1) - 1)
              pump()
            }
            fn().then(
              (v) => {
                done()
                resolve(v)
              },
              (e: unknown) => {
                done()
                reject(e)
              },
            )
          },
        })
        pump()
      })
    },
  }
}

export interface CompareColumn {
  /** Sütunun kalıcı anahtarı (React ve şerit eşlemesi için); model değişse de aynı kalır. */
  key: string
  model: string
}

export const MAX_COLUMNS = 4
/** Varsayılan sıra: uygulamanın varsayılan modeli, ardından 29.11.2026 görsel denemesinde doğru yanıt veren modeller. */
export const PREFERRED_MODELS = ['glm-5.3', 'deepseek-v4.1-flash', 'gemma-4-31b', 'qwen3.8-flash-next']

/** Kayıtlı model listesini sütunlara çevirir; 2–4 sütun dışındaki kayıtlar varsayılana döner. */
export function columnsFrom(ids: unknown, makeKey: () => string): CompareColumn[] {
  const list = Array.isArray(ids) && ids.every((x) => typeof x === 'string') ? (ids as string[]).slice(0, MAX_COLUMNS) : []
  return (list.length >= 2 ? list : PREFERRED_MODELS.slice(0, 2)).map((model) => ({ key: makeKey(), model }))
}

/** Katalogda olmayan sütun modellerini, henüz kullanılmayan uygun modellerle değiştirir. */
export function reconcileColumns(columns: CompareColumn[], available: string[]): CompareColumn[] {
  if (!available.length) return columns
  const used = new Set(columns.map((c) => c.model).filter((m) => available.includes(m)))
  const pool = [...PREFERRED_MODELS.filter((m) => available.includes(m)), ...available].filter((m, i, a) => a.indexOf(m) === i)
  let changed = false
  const next = columns.map((c) => {
    if (available.includes(c.model)) return c
    changed = true
    const pick = pool.find((m) => !used.has(m)) ?? available[0]
    used.add(pick)
    return { ...c, model: pick }
  })
  return changed ? next : columns
}

/** Yeni sütun için önce kullanılmayan tercihli model. */
export function nextModel(columns: CompareColumn[], available: string[]): string | undefined {
  const used = new Set(columns.map((c) => c.model))
  const pool = [...PREFERRED_MODELS.filter((m) => available.includes(m)), ...available]
  return pool.find((m) => !used.has(m)) ?? available[0]
}
