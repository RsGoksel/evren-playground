import { describe, expect, it } from 'vitest'
import { baseName, blockText, boxPercent, categoryLabel, defaultStudio, htmlTablesToMarkdown, isPdf, modelsForTask, normalizeStudio } from './studio'

describe('OCR yardımcıları', () => {
  it('iki modelin kategori adlarını Türkçeleştirir', () => {
    expect(categoryLabel('Section-header')).toBe('Başlık')
    expect(categoryLabel('sub_title')).toBe('Alt başlık')
    expect(categoryLabel('Text')).toBe('Metin')
    expect(categoryLabel('Bilinmeyen')).toBe('Bilinmeyen')
    expect(categoryLabel(null)).toBe('Blok')
  })
  it('bbox değerini sayfaya göre yüzdeye çevirir ve sınırlar', () => {
    // 29.11.2026 dots-ocr yanıtı: sayfa 420×595, başlık [38, 46, 195, 64]
    const box = boxPercent([38, 46, 195, 64], 420, 595)!
    expect(box.left).toBeCloseTo(9.05, 1)
    expect(box.width).toBeCloseTo(37.38, 1)
    expect(boxPercent([0, 0, 900, 900], 420, 595)).toEqual({ left: 0, top: 0, width: 100, height: 100 })
    expect(boxPercent([10, 10, 5, 20], 100, 100)).toBeNull()
    expect(boxPercent([1, 2], 100, 100)).toBeNull()
  })
  it('PDF ve dosya adını tanır', () => {
    expect(isPdf({ type: 'application/pdf', name: 'a' })).toBe(true)
    expect(isPdf({ type: '', name: 'Tarama.PDF' })).toBe(true)
    expect(isPdf({ type: 'image/png', name: 'a.png' })).toBe(false)
    expect(baseName('tarama.final.png')).toBe('tarama.final')
    expect(baseName('.png')).toBe('dosya')
  })
})

describe('stüdyo ayarları', () => {
  it('eksik ve bozuk kayıtları varsayılanla tamamlar', () => {
    expect(normalizeStudio(null)).toEqual(defaultStudio())
    const s = normalizeStudio({ tool: 'tts', tts: { voice: 'kaan', format: 'flac' }, asr: { format: 'verbose_json' } })
    expect(s.tool).toBe('tts')
    expect(s.tts.voice).toBe('kaan')
    expect(s.tts.format).toBe('mp3')
    expect(s.tts.model).toBe('voxcpm2')
    expect(s.asr.format).toBe('json')
    expect(normalizeStudio({ tool: 'bilinmeyen' }).tool).toBe('ocr')
  })
  it('görev modellerini katalogdan, yoksa varsayılandan alır', () => {
    const models = [
      { id: 'dots-ocr', task: 'ocr' },
      { id: 'glm-5.3', task: 'chat' },
    ]
    expect(modelsForTask(models, 'ocr', ['x'])).toEqual(['dots-ocr'])
    expect(modelsForTask(models, 'tts', ['voxcpm2'])).toEqual(['voxcpm2'])
  })
})

describe('htmlTablesToMarkdown', () => {
  it('dots-ocr tablosunu (thead/tbody) Markdown tablosuna çevirir', () => {
    const html = 'Önce\n\n<table><thead><tr><td>Gün</td><td>GPU</td></tr></thead><tbody><tr><td>Pazartesi</td><td>T4 × 2</td></tr></tbody></table>\n\nSonra'
    expect(htmlTablesToMarkdown(html)).toBe('Önce\n\n\n| Gün | GPU |\n| --- | --- |\n| Pazartesi | T4 × 2 |\n\n\nSonra')
  })
  it('deepseek-ocr-2 tablosunu (düz tr), varlıkları ve boru işaretini işler', () => {
    const md = htmlTablesToMarkdown('<table><tr><th>A &amp; B</th><td>x|y</td></tr><tr><td>1<br>2</td></tr></table>')
    expect(md.trim().split('\n')).toEqual(['| A & B | x\\|y |', '| --- | --- |', '| 1 2 |  |'])
  })
  it('hücresiz tabloyu ve tablo olmayan metni olduğu gibi bırakır', () => {
    expect(htmlTablesToMarkdown('<table></table>')).toBe('<table></table>')
    expect(htmlTablesToMarkdown('düz metin')).toBe('düz metin')
  })
  it('blok metninden başlık işaretini kaldırır', () => {
    expect(blockText('# Haftalık GPU planı')).toBe('Haftalık GPU planı')
  })
})
