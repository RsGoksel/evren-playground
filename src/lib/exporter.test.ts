import { describe, expect, it } from 'vitest'
import { chatToMarkdown, exportFileName, exportJson, parseImport, withFreshIds } from './exporter'
import { defaultSettings } from './params'
import type { Chat } from './types'

const chat: Chat = {
  id: 'c1',
  title: 'Şehir nüfusları ve İstanbul',
  createdAt: Date.parse('2026-11-29T10:00:00Z'),
  updatedAt: Date.parse('2026-11-29T10:01:00Z'),
  settings: { ...defaultSettings(), system: 'Kısa yaz.' },
  messages: [
    { id: 'u1', role: 'user', content: 'Merhaba', images: ['data:image/png;base64,AAA'] },
    { id: 'a1', role: 'assistant', content: 'Selam!', reasoning: 'düşündüm', stats: { ms: 10, model: 'glm-5.3' } },
    { id: 'p', role: 'assistant', content: '', pending: true },
  ],
}

describe('exporter', () => {
  it('dosya adını Türkçe karakterleri sadeleştirerek üretir', () => {
    expect(exportFileName(chat, 'md', new Date('2026-11-29T12:00:00Z'))).toBe('sehir-nufuslari-ve-istanbul-2026-11-29.md')
  })
  it('Markdown çıktısı mesajları, düşünmeyi ve görsel sayısını içerir; bekleyen mesajı atlar', () => {
    const md = chatToMarkdown(chat)
    expect(md).toContain('# Şehir nüfusları ve İstanbul')
    expect(md).toContain('## Siz\n\nMerhaba\n\n_[1 görsel]_')
    expect(md).toContain('<details><summary>Düşünme</summary>')
    expect(md).toContain('> Kısa yaz.')
    expect(md.match(/## glm-5.3/g)).toHaveLength(1)
  })
  it('JSON dışa aktarma geri yüklenebilir ve görselleri korur', () => {
    const back = parseImport(exportJson([chat]))
    expect(back).toHaveLength(1)
    expect(back[0].messages).toHaveLength(2)
    expect(back[0].messages[0].images).toEqual(['data:image/png;base64,AAA'])
    expect(back[0].settings.outputFormat).toBe('text')
  })
  it('eski sürüm ayarlarını tamamlar (jsonMode → json_object)', () => {
    const legacy = { ...chat, settings: { model: 'glm-5.3', jsonMode: true } }
    expect(parseImport(JSON.stringify(legacy))[0].settings.outputFormat).toBe('json_object')
  })
  it('geçersiz dosyayı reddeder', () => {
    expect(() => parseImport('{"a":1}')).toThrow('sohbeti bulunamadı')
    expect(() => parseImport('değil json')).toThrow('geçerli JSON değil')
  })
  it('çakışan kimlikleri yeniler', () => {
    const [fresh] = withFreshIds([chat], [chat])
    expect(fresh.id).not.toBe('c1')
    expect(fresh.messages[0].id).not.toBe('u1')
  })
})
