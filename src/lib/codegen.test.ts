import { describe, expect, it } from 'vitest'
import { curlSnippet, javascriptSnippet, pythonSnippet } from './codegen'

const body = {
  model: 'glm-5.3',
  messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } }, { type: 'text', text: "it's" }] }],
  max_tokens: 4096,
  stream: true,
  stream_options: { include_usage: true },
  thinking: false,
  top_k: 40,
  reasoning_effort: 'high',
}

describe('codegen', () => {
  it('anahtarı koda yazmaz, görseli gizler, akış alanlarını çıkarır', () => {
    for (const s of [curlSnippet(body), pythonSnippet(body), javascriptSnippet(body)]) {
      expect(s).not.toContain('evren_')
      expect(s).not.toContain('AAAA')
      expect(s).toContain('<base64-gorsel>')
      expect(s).not.toContain('stream_options')
    }
  })
  it('Python örneğinde standart dışı alanları extra_body içine koyar', () => {
    const py = pythonSnippet(body)
    expect(py).toContain('extra_body=')
    expect(py).toContain('"thinking": False')
    expect(py).toContain('reasoning_effort="high"')
  })
  it('curl örneğinde tek tırnağı kabuk için kaçışlar', () => {
    expect(curlSnippet(body)).toContain(`it'\\''s`)
  })
})
