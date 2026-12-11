import { describe, expect, it } from 'vitest'
import { applyCompaction, canCompact, compactSettings, compactedCount, compactInstruction, undoCompaction } from './compact'
import { buildChatBody, contextBreakdown, defaultSettings, fileBlock, messageText, toApiMessages, withPrePrompt } from './params'
import type { ChatMessage } from './types'

const u = (id: string, content: string): ChatMessage => ({ id, role: 'user', content })
const a = (id: string, content: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id, role: 'assistant', content, ...extra })

describe('sıkıştırma', () => {
  const history = [u('1', 'Merhaba, adım Ali.'), a('2', 'Merhaba Ali!'), u('3', 'Bir fonksiyon yaz.'), a('4', '```py\ndef f(): pass\n```')]

  it('özetten öncekiler isteğe gitmez, özet sistem talimatına eklenir', () => {
    const compacted = applyCompaction([...history, a('s', 'Ali bir fonksiyon istedi.', { summary: true })], 's')
    const api = toApiMessages('Kısa yanıtla.', [...compacted, u('5', 'Devam et.')], false)
    expect(api).toEqual([
      { role: 'system', content: 'Kısa yanıtla.\n\nBu sohbetin önceki bölümünün özeti:\nAli bir fonksiyon istedi.' },
      { role: 'user', content: 'Devam et.' },
    ])
  })

  it('ikinci sıkıştırma önceki özeti de kapatır; geri alma yalnız sonuncuyu çözer', () => {
    const first = applyCompaction([...history, a('s1', 'özet 1', { summary: true })], 's1')
    const second = applyCompaction([...first, u('5', 'yeni'), a('6', 'yanıt'), a('s2', 'özet 2', { summary: true })], 's2')
    expect(second.filter((m) => !m.compacted).map((m) => m.id)).toEqual(['s2'])
    expect(compactedCount(second, 's2')).toBe(2)
    const undone = undoCompaction(second, 's2')
    expect(undone.filter((m) => !m.compacted).map((m) => m.id)).toEqual(['s1', '5', '6'])
    expect(undoCompaction(undone, 's1').every((m) => !m.compacted)).toBe(true)
  })

  it('yalnız özet kaldıysa yeniden sıkıştırılmaz', () => {
    expect(canCompact(history)).toBe(true)
    expect(canCompact(applyCompaction([...history, a('s', 'özet', { summary: true })], 's'))).toBe(false)
  })

  it('özetleme isteğine ön istem ve sistem talimatı gitmez; önceki özet gider', () => {
    const s = compactSettings({ ...defaultSettings(), system: 'Adım Ayşe.' }, undefined)
    const body = buildChatBody(s, undefined, [a('s', 'eski özet', { summary: true }), u('1', 'soru'), u('x', compactInstruction())])
    const msgs = body.messages as { role: string; content: string }[]
    expect(msgs[0]).toEqual({ role: 'system', content: 'Bu sohbetin önceki bölümünün özeti:\neski özet' })
    expect(body.thinking).toBeUndefined()
  })

  it('odak isteği talimata eklenir', () => {
    expect(compactInstruction('kod')).toContain('Özellikle şuna odaklan: kod')
    expect(compactInstruction()).not.toContain('odaklan')
  })

  it('bağlam ölçeri sıkıştırılan geçmişi ve özetleme isteğinin token sayısını saymaz', () => {
    const big = [u('1', 'x'.repeat(35000)), a('2', 'y', { stats: { ms: 1, model: 'm', promptTokens: 10000, completionTokens: 5 } })]
    const s = a('s', 'kısa özet', { summary: true, stats: { ms: 1, model: 'm', promptTokens: 10010, completionTokens: 50 } })
    const b = contextBreakdown(defaultSettings(), undefined, applyCompaction([...big, s], 's'), '')
    expect(b.history).toBeLessThan(10)
  })
})

describe('ön istem ve ek dosyalar', () => {
  it('ön istem sistem talimatından önce gelir', () => {
    const s = withPrePrompt({ ...defaultSettings(), system: 'Kısa yanıtla.' }, 'Adım Ayşe.')
    expect(s.system).toBe('Adım Ayşe.\n\nKısa yanıtla.')
    const body = buildChatBody(withPrePrompt(defaultSettings(), 'Adım Ayşe.'), undefined, [u('1', 'Selam')])
    expect((body.messages as { role: string }[])[0]).toEqual({ role: 'system', content: 'Adım Ayşe.' })
  })

  it('boş ön istem ayarları değiştirmez', () => {
    const s = defaultSettings()
    expect(withPrePrompt(s, '  ')).toBe(s)
  })

  it('dosya kod bloğu olarak eklenir; içindeki ``` bloğu bozmaz', () => {
    const block = fileBlock({ name: 'not.md', text: 'a\n```js\nx\n```\n' })
    expect(block).toBe('Ek dosya: not.md\n````md\na\n```js\nx\n```\n````')
    expect(messageText({ ...u('1', 'Bunu özetle'), files: [{ name: 'a.py', text: 'print(1)' }] })).toBe('Bunu özetle\n\nEk dosya: a.py\n```py\nprint(1)\n```')
  })
})

describe('ek dosya türü', async () => {
  const { isTextFile } = await import('./attachments')
  it('uzantı ya da MIME türünden metin dosyasını tanır', () => {
    expect(isTextFile('a.py', '')).toBe(true)
    expect(isTextFile('veri.CSV', '')).toBe(true)
    expect(isTextFile('Dockerfile', '')).toBe(true)
    expect(isTextFile('not', 'text/plain')).toBe(true)
    expect(isTextFile('rapor.pdf', 'application/pdf')).toBe(false)
    expect(isTextFile('arsiv.zip', '')).toBe(false)
  })
})
