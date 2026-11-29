import { describe, expect, it } from 'vitest'
import { bestIndexes, columnsFrom, createLimiter, nextModel, reconcileColumns, timeAxis } from './compare'

describe('timeAxis', () => {
  it('1, 2, 5 adımlarıyla yuvarlar', () => {
    expect(timeAxis(8200)).toEqual({ max: 10000, ticks: [0, 5000, 10000] })
    expect(timeAxis(2300)).toEqual({ max: 3000, ticks: [0, 1000, 2000, 3000] })
  })
  it('en az bir saniyelik eksen kurar', () => {
    expect(timeAxis(0)).toEqual({ max: 1000, ticks: [0, 500, 1000] })
  })
  it('uzun sürelerde dört civarı aralık bırakır', () => {
    expect(timeAxis(47_000)).toEqual({ max: 60_000, ticks: [0, 20_000, 40_000, 60_000] })
  })
})

describe('bestIndexes', () => {
  it('düşük ya da yüksek olanı seçer', () => {
    expect([...bestIndexes([3, 1, 2], 'low')]).toEqual([1])
    expect([...bestIndexes([3, 1, 2], 'high')]).toEqual([0])
  })
  it('bilinmeyenleri atlar, tek değerde işaret koymaz', () => {
    expect([...bestIndexes([undefined, 5, undefined], 'low')]).toEqual([])
    expect([...bestIndexes([undefined, 5, 7], 'low')]).toEqual([1])
  })
  it('herkes eşitse (ör. hepsi ücretsiz) işaret koymaz, yakın eşitlikleri birlikte işaretler', () => {
    expect(bestIndexes([0, 0, 0], 'low').size).toBe(0)
    expect([...bestIndexes([100, 100.5, 140], 'low')]).toEqual([0, 1])
  })
})

describe('createLimiter', () => {
  const tick = () => new Promise((r) => setTimeout(r, 0))

  it('toplam ve model başına sınırı uygular, sırayı korur', async () => {
    const limiter = createLimiter(3, 2)
    const started: string[] = []
    const gates = new Map<string, () => void>()
    const job = (name: string, model: string) =>
      limiter.run(model, () => {
        started.push(name)
        return new Promise<void>((resolve) => gates.set(name, resolve))
      })
    const all = Promise.all([job('a1', 'a'), job('a2', 'a'), job('a3', 'a'), job('b1', 'b'), job('c1', 'c')])
    await tick()
    expect(started).toEqual(['a1', 'a2', 'b1'])
    gates.get('a1')!()
    await tick()
    expect(started).toEqual(['a1', 'a2', 'b1', 'a3'])
    gates.get('b1')!()
    await tick()
    expect(started).toContain('c1')
    for (const [, open] of gates) open()
    await all
  })

  it('hata veren iş yerini boşaltır', async () => {
    const limiter = createLimiter(1, 1)
    const failing = limiter.run('a', () => Promise.reject(new Error('x')))
    const next = limiter.run('a', () => Promise.resolve('tamam'))
    await expect(failing).rejects.toThrow('x')
    await expect(next).resolves.toBe('tamam')
  })
})

describe('sütunlar', () => {
  let n = 0
  const key = () => `k${n++}`

  it('kayıtlı listeyi 2–4 sütuna çevirir, bozuk kayıtta varsayılana döner', () => {
    expect(columnsFrom(['x', 'y', 'z'], key).map((c) => c.model)).toEqual(['x', 'y', 'z'])
    expect(columnsFrom(['a', 'b', 'c', 'd', 'e'], key)).toHaveLength(4)
    expect(columnsFrom(['tek'], key).map((c) => c.model)).toEqual(['glm-5.3', 'deepseek-v4.1-flash'])
    expect(columnsFrom({ bozuk: true }, key)).toHaveLength(2)
  })

  it('katalogda olmayan modeli kullanılmayan uygun modelle değiştirir', () => {
    const cols = [
      { key: '1', model: 'glm-5.3' },
      { key: '2', model: 'kaldirildi' },
    ]
    const next = reconcileColumns(cols, ['glm-5.3', 'gemma-4-31b'])
    expect(next.map((c) => c.model)).toEqual(['glm-5.3', 'gemma-4-31b'])
    expect(next[1].key).toBe('2')
    expect(reconcileColumns(next, ['glm-5.3', 'gemma-4-31b'])).toBe(next)
  })

  it('yeni sütun için kullanılmayan tercihli modeli önerir', () => {
    const cols = [{ key: '1', model: 'glm-5.3' }]
    expect(nextModel(cols, ['glm-5.3', 'deepseek-v4.1-flash', 'zeta'])).toBe('deepseek-v4.1-flash')
    expect(nextModel([{ key: '1', model: 'zeta' }], ['zeta'])).toBe('zeta')
  })
})
