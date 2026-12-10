import { describe, expect, it } from 'vitest'
import { calibrateScale, chatCost, estimateCost, fmtCR, priceInfo, pricedModel } from './cost'
import type { ChatMessage, EvrenModel } from './types'

const paid: EvrenModel = { id: 'x', pricing: { prompt_token_price: 2, completion_token_price: 8, currency: 'CR', free_until: null } }
const promo: EvrenModel = { id: 'y', pricing: { prompt_token_price: 2, completion_token_price: 8, currency: 'CR', free_until: '2026-12-01' } }

describe('priceInfo', () => {
  it('free_until gelecekteyse ücretsiz sayar', () => {
    expect(priceInfo(promo, Date.parse('2026-11-29')).free).toBe(true)
    expect(priceInfo(promo, Date.parse('2026-12-02')).free).toBe(false)
  })
  it('fiyatlar sıfırsa ücretsiz sayar', () => {
    expect(priceInfo({ id: 'z', pricing: { prompt_token_price: 0, completion_token_price: 0 } }).free).toBe(true)
  })
})

describe('estimateCost', () => {
  it('girdi alt sınır, girdi + çıktı sınırı üst sınırdır', () => {
    expect(estimateCost(paid, 1000, 500, 1e-6)).toEqual({ min: 0.002, max: 0.006 })
  })
  it('ücretsiz modelde null döner', () => {
    expect(estimateCost(promo, 1000, 500, 1, Date.parse('2026-11-29'))).toBeNull()
  })
})

describe('calibrateScale', () => {
  // 1000 girdi × 2 + 100 çıktı × 8 = 2800 nominal
  it('tahsilatın liste fiyatına oranını öğrenir (10.12.2026: 2 kat)', () => {
    expect(calibrateScale(5600, 1000, 100, paid)).toBeCloseTo(2)
  })
  it('fiyat birimi farklıysa (milyon token başına) onu da oranla yakalar', () => {
    expect(calibrateScale(0.0056, 1000, 100, paid)).toBeCloseTo(2e-6)
  })
  it('yuvarlamanın baskın olduğu küçük tahsilattan öğrenmez', () => {
    // deepseek 22 girdi + 3 çıktı: liste 0,000019 CR, kesilen 0,0001 CR (en küçük birim)
    expect(calibrateScale(0.0001, 22, 3, paid)).toBeNull()
  })
  it('tahsilat ya da fiyat yoksa null döner', () => {
    expect(calibrateScale(0, 1000, 100, paid)).toBeNull()
    expect(calibrateScale(1, 1000, 100, { id: 'f' })).toBeNull()
  })
})

describe('chatCost ve fmtCR', () => {
  it('mesaj tahsilatlarını toplar', () => {
    const m = (cr?: string): ChatMessage => ({ id: cr ?? 'n', role: 'assistant', content: '', stats: { ms: 1, model: 'x', creditsCharged: cr } })
    expect(chatCost([m('0.0012'), m('0.0030'), m()])).toBeCloseTo(0.0042)
  })
  it('Türkçe biçimler', () => {
    expect(fmtCR(0)).toBe('0 CR')
    expect(fmtCR(0.00001)).toBe('< 0,0001 CR')
    expect(fmtCR(1.25)).toBe('1,25 CR')
  })
})

describe('pricedModel', () => {
  const glm: EvrenModel = { id: 'glm-5.3' }
  const glmBig: EvrenModel = { id: 'glm-5.3-pro' }
  const auto: EvrenModel = { id: 'auto' }
  const all = [auto, glm, glmBig]

  it('auto dışındaki istekte istenen modeldir', () => {
    expect(pricedModel(all, glm, 'zai/başka')).toBe(glm)
  })
  it('auto isteğinde çalışan modelin en uzun önek eşleşmesini bulur', () => {
    expect(pricedModel(all, auto, 'zai/glm-5.3-fp8')).toBe(glm)
    expect(pricedModel(all, auto, 'zai/glm-5.3-pro-fp8')).toBe(glmBig)
  })
  it('eşleşme yoksa ölçek öğrenilmesin diye undefined döner', () => {
    expect(pricedModel(all, auto, 'x/bilinmeyen')).toBeUndefined()
    expect(pricedModel(all, auto, undefined)).toBeUndefined()
  })
})
