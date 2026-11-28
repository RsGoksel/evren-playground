import { describe, expect, it } from 'vitest'
import { buildChatBody, contextBreakdown, defaultSettings, effortOptions, paramWarnings, parseEffortError, toApiMessages } from './params'
import type { ChatMessage, EvrenModel } from './types'

const glm: EvrenModel = {
  id: 'glm-5.3',
  task: 'chat',
  context_length: 524288,
  default_max_output_tokens: 16384,
  capabilities: { thinking: true, reasoning_effort: true, top_k: true, seed: true, stop: true, response_format: true, vision: false },
}
const qwen: EvrenModel = { ...glm, id: 'qwen3.8-flash-next', capabilities: { ...glm.capabilities, vision: true } }
const vl: EvrenModel = { id: 'qwen3-vl-30b', task: 'vision_chat', capabilities: { thinking: false, vision: true, top_k: true } }
const auto: EvrenModel = { id: 'auto', task: 'chat', capabilities: { thinking: false, top_k: false, seed: false, stop: false } }

const user = (content: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: content, role: 'user', content, ...extra })

describe('effortOptions', () => {
  it('bilinen model listelerini döndürür', () => {
    expect(effortOptions(glm)).toEqual(['none', 'low', 'high', 'xhigh', 'max'])
    expect(effortOptions(qwen)).toEqual(['none', 'low', 'medium', 'xhigh'])
  })
  it('efor desteklemeyen modelde boş döner', () => {
    expect(effortOptions(vl)).toEqual([])
    expect(effortOptions(undefined)).toEqual([])
  })
  it('öğrenilen değerler bilinen listenin önüne geçer', () => {
    expect(effortOptions(glm, { 'glm-5.3': ['none', 'low'] })).toEqual(['none', 'low'])
  })
})

describe('parseEffortError', () => {
  it('Qwen hata metnini çözer', () => {
    expect(parseEffortError('Unexpected reasoning effort max. Supported types are xhigh (default), medium, and low.')).toEqual([
      'none',
      'xhigh',
      'medium',
      'low',
    ])
  })
  it('EVREN Türkçe hata metnini çözer', () => {
    expect(parseEffortError("model 'x' reasoning_effort olarak yalnız şunları kabul ediyor: low, high")).toEqual(['none', 'low', 'high'])
  })
  it('ilgisiz metinde null döner', () => {
    expect(parseEffortError('başka bir hata')).toBeNull()
  })
})

describe('buildChatBody', () => {
  it('varsayılan ayarlarda yalnız zorunlu alanları gönderir', () => {
    const body = buildChatBody(defaultSettings(), glm, [user('Merhaba')])
    expect(body).toEqual({
      model: 'glm-5.3',
      messages: [{ role: 'user', content: 'Merhaba' }],
      max_tokens: 4096,
      stream: true,
      stream_options: { include_usage: true },
    })
  })

  it('düşünmeyi kapatırken thinking:false gönderir ve eforu atlar', () => {
    const body = buildChatBody({ ...defaultSettings(), thinking: 'off', effort: 'high' }, glm, [user('a')])
    expect(body.thinking).toBe(false)
    expect(body).not.toHaveProperty('reasoning_effort')
  })

  it('geçersiz efor değerini göndermez (Qwen max kabul etmez)', () => {
    const body = buildChatBody({ ...defaultSettings('qwen3.8-flash-next'), thinking: 'on', effort: 'max' }, qwen, [user('a')])
    expect(body.thinking).toBe(true)
    expect(body).not.toHaveProperty('reasoning_effort')
  })

  it('geçerli eforu gönderir', () => {
    const body = buildChatBody({ ...defaultSettings('qwen3.8-flash-next'), effort: 'medium' }, qwen, [user('a')])
    expect(body.reasoning_effort).toBe('medium')
  })

  it('düşünme desteklemeyen modele thinking göndermez (qwen3-vl 400 döner)', () => {
    const body = buildChatBody({ ...defaultSettings('qwen3-vl-30b'), thinking: 'off' }, vl, [user('a')])
    expect(body).not.toHaveProperty('thinking')
  })

  it('model desteklemiyorsa top_k, seed, stop göndermez', () => {
    const s = { ...defaultSettings('auto'), topK: 40, seed: 7, stop: ['###'], jsonMode: true }
    const body = buildChatBody(s, auto, [user('a')])
    expect(body).not.toHaveProperty('top_k')
    expect(body).not.toHaveProperty('seed')
    expect(body).not.toHaveProperty('stop')
    expect(body).not.toHaveProperty('response_format')
  })

  it('örnekleme ve gelişmiş alanları destekleyen modele gönderir', () => {
    const s = { ...defaultSettings(), temperature: 0.4, topP: 0.9, topK: 40, seed: 7, stop: ['###', ''], jsonMode: true, presencePenalty: 0.2 }
    const body = buildChatBody(s, glm, [user('a')], { stream: false })
    expect(body).toMatchObject({ temperature: 0.4, top_p: 0.9, top_k: 40, seed: 7, stop: ['###'], presence_penalty: 0.2, response_format: { type: 'json_object' } })
    expect(body).not.toHaveProperty('stream')
  })

  it('sistem talimatını başa koyar, düşünme metnini ve hatalı/bekleyen mesajları atlar', () => {
    const messages: ChatMessage[] = [
      user('soru'),
      { id: 'a', role: 'assistant', content: 'cevap', reasoning: 'gizli düşünce' },
      { id: 'b', role: 'assistant', content: '', error: 'HTTP 500' },
      { id: 'c', role: 'assistant', content: '', pending: true },
    ]
    expect(toApiMessages('Kısa yaz.', messages, false)).toEqual([
      { role: 'system', content: 'Kısa yaz.' },
      { role: 'user', content: 'soru' },
      { role: 'assistant', content: 'cevap' },
    ])
  })

  it('görselleri yalnız görsel destekleyen modele gönderir', () => {
    const m = [user('bu ne?', { images: ['data:image/png;base64,AAA'] })]
    expect(toApiMessages('', m, false)).toEqual([{ role: 'user', content: 'bu ne?' }])
    expect(toApiMessages('', m, true)).toEqual([
      {
        role: 'user',
        content: [
          { type: 'text', text: 'bu ne?' },
          { type: 'image_url', image_url: { url: 'data:image/png;base64,AAA' } },
        ],
      },
    ])
  })
})

describe('paramWarnings', () => {
  it('düşünme açıkken düşük çıktı sınırını uyarır', () => {
    const w = paramWarnings({ ...defaultSettings(), maxTokens: 512 }, glm)
    expect(w.map((x) => x.field)).toContain('maxTokens')
  })
  it('düşünme kapalıyken düşük sınır serbesttir', () => {
    expect(paramWarnings({ ...defaultSettings(), maxTokens: 512, thinking: 'off' }, glm)).toEqual([])
  })
  it('bağlam taşmasını uyarır', () => {
    const w = paramWarnings({ ...defaultSettings(), maxTokens: 10000 }, { ...glm, context_length: 12000 }, 5000)
    expect(w.map((x) => x.field)).toContain('context')
  })
})

describe('contextBreakdown', () => {
  it('son yanıtın usage değerinden kesin geçmişi hesaplar', () => {
    const messages: ChatMessage[] = [
      user('soru'),
      { id: 'a', role: 'assistant', content: 'cevap', stats: { ms: 1, model: 'glm-5.3', promptTokens: 120, completionTokens: 80, reasoningTokens: 30 } },
    ]
    const c = contextBreakdown(defaultSettings(), glm, messages, '')
    expect(c.exact).toBe(true)
    expect(c.history).toBe(170)
    expect(c.window).toBe(524288)
    expect(c.reserve).toBe(4096)
  })
  it('yanıt yokken tahmin eder', () => {
    const c = contextBreakdown(defaultSettings(), glm, [user('1234567')], 'abcdefg')
    expect(c.exact).toBe(false)
    expect(c.history).toBe(2)
    expect(c.draft).toBe(2)
  })
})
