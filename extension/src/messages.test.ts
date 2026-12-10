import { describe, expect, it } from 'vitest'
import { parseToolInput, toApiMessages } from './messages'

describe('toApiMessages', () => {
  it('metin, araç çağrısı ve sonucu OpenAI sırasıyla çevirir', () => {
    const out = toApiMessages(
      [
        { role: 'user', parts: [{ kind: 'text', text: 'Ankara hava?' }] },
        { role: 'assistant', parts: [{ kind: 'toolCall', id: 'c1', name: 'hava', input: { sehir: 'Ankara' } }] },
        { role: 'user', parts: [{ kind: 'toolResult', callId: 'c1', text: '{"derece":7}' }, { kind: 'text', text: 'Kısa yaz.' }] },
      ],
      false,
    )
    expect(out).toEqual([
      { role: 'user', content: 'Ankara hava?' },
      { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'hava', arguments: '{"sehir":"Ankara"}' } }] },
      { role: 'tool', tool_call_id: 'c1', content: '{"derece":7}' },
      { role: 'user', content: 'Kısa yaz.' },
    ])
  })

  it('görseli görsel alan modele data URI olarak, almayana not olarak gönderir', () => {
    const msg = [{ role: 'user' as const, parts: [{ kind: 'text' as const, text: 'Bu ne?' }, { kind: 'image' as const, mimeType: 'image/png', data: new Uint8Array([1, 2, 3]) }] }]
    expect(toApiMessages(msg, true)[0].content).toEqual([
      { type: 'text', text: 'Bu ne?' },
      { type: 'image_url', image_url: { url: 'data:image/png;base64,AQID' } },
    ])
    expect(toApiMessages(msg, false)[0].content).toMatch(/^Bu ne\?\n\[Görsel eklendi/)
  })

  it('boş mesajları atlar, sistem rolünü korur', () => {
    expect(toApiMessages([{ role: 'system', parts: [{ kind: 'text', text: 'Türkçe yanıtla.' }] }, { role: 'assistant', parts: [] }], false)).toEqual([
      { role: 'system', content: 'Türkçe yanıtla.' },
    ])
  })
})

describe('parseToolInput', () => {
  it('JSON nesnesi döndürür, bozuk girdide boş nesne', () => {
    expect(parseToolInput('{"a":1}')).toEqual({ a: 1 })
    expect(parseToolInput('{"a":')).toEqual({})
    expect(parseToolInput('')).toEqual({})
    expect(parseToolInput('"metin"')).toEqual({})
  })
})
