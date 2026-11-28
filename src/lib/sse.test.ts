import { describe, expect, it } from 'vitest'
import { createSSEParser } from './sse'

function collect(chunks: string[]): string[] {
  const out: string[] = []
  const p = createSSEParser((d) => out.push(d))
  chunks.forEach((c) => p.push(c))
  p.flush()
  return out
}

describe('createSSEParser', () => {
  it('parçalara bölünmüş olayları birleştirir', () => {
    expect(collect(['data: {"a"', ':1}\n', '\ndata: [DONE]\n\n'])).toEqual(['{"a":1}', '[DONE]'])
  })
  it('CRLF satır sonlarını işler', () => {
    expect(collect(['data: x\r\n\r\ndata: y\r\n\r\n'])).toEqual(['x', 'y'])
  })
  it('data dışındaki satırları yok sayar, son olayı flush ile verir', () => {
    expect(collect([': ping\n\nevent: m\ndata: z'])).toEqual(['z'])
  })
})
