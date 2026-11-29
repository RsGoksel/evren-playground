import { describe, expect, it } from 'vitest'
import { serviceErrorText } from './errors'
import { EvrenError } from './evren'
import { fmtBytes, fmtUntil } from './format'

describe('biçimler', () => {
  it('bayt boyutunu yazar', () => {
    expect(fmtBytes(512)).toBe('512 B')
    expect(fmtBytes(1536)).toBe('2 KB')
    expect(fmtBytes(5.4 * 1024 * 1024)).toBe('5,4 MB')
  })
  it('ücretsiz dönem bitişini ek getirmeden yazar', () => {
    expect(fmtUntil('2026-12-01')).toBe('1 Aralık tarihine kadar')
  })
})

describe('serviceErrorText', () => {
  it('ağ hatasında ne yapılacağını söyler', () => {
    expect(serviceErrorText(new TypeError('Failed to fetch'))).toMatch(/ulaşılamadı/)
  })
  it('durum koduna göre yön verir', () => {
    expect(serviceErrorText(new EvrenError(401, 'x'))).toMatch(/Anahtar reddedildi/)
    expect(serviceErrorText(new EvrenError(503, 'Model şu anda dolu, lütfen kısa bir süre sonra tekrar deneyin.', { code: 'model_capacity_exhausted' }))).toBe(
      'Model şu an dolu; EVREN isteği kabul etmedi. Birkaç saniye sonra yeniden deneyin.',
    )
    expect(serviceErrorText(new EvrenError(503, 'Bakımda'))).toBe('EVREN geçici olarak yanıt veremiyor: Bakımda')
    expect(serviceErrorText(new EvrenError(403, 'x', { code: 'terms_not_accepted' }))).toMatch(/şartları/)
    expect(serviceErrorText(new EvrenError(500, 'Beklenmeyen', { requestId: 'abc' }))).toBe('Beklenmeyen (HTTP 500, istek kimliği abc)')
  })
})
