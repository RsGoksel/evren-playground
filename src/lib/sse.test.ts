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

describe('mergeToolCallDeltas', () => {
  it('araç çağrısı parçalarını index ile birleştirir', async () => {
    const { mergeToolCallDeltas } = await import('./evren')
    let calls = mergeToolCallDeltas([], [{ index: 0, id: 't1', function: { name: 'hava', arguments: '{"sehir": "' } }])
    calls = mergeToolCallDeltas(calls, [{ index: 0, function: { arguments: 'İstanbul"}' } }])
    calls = mergeToolCallDeltas(calls, [{ index: 1, id: 't2', function: { name: 'saat', arguments: '{}' } }])
    expect(calls).toEqual([
      { id: 't1', name: 'hava', arguments: '{"sehir": "İstanbul"}' },
      { id: 't2', name: 'saat', arguments: '{}' },
    ])
  })

  it("index 1'den başlayan çağrıyı bölmez, index'siz devam parçasını son çağrıya ekler", async () => {
    const { mergeToolCallDeltas, settleToolCalls } = await import('./evren')
    let slots = mergeToolCallDeltas([], [{ index: 1, function: { name: 'hava', arguments: '{"a":' } }])
    slots = mergeToolCallDeltas(slots, [{ index: 1, function: { arguments: '1}' } }])
    slots = mergeToolCallDeltas(slots, [{ function: { arguments: ' ' } }])
    expect(settleToolCalls(slots)).toEqual([{ id: 'call_1', name: 'hava', arguments: '{"a":1} ' }])
  })

  it('kimliği gelmeyen çağrılara ayrı yerel kimlik verir', async () => {
    const { mergeToolCallDeltas, settleToolCalls } = await import('./evren')
    const slots = mergeToolCallDeltas([], [
      { function: { name: 'a', arguments: '{}' } },
      { function: { name: 'b', arguments: '{}' } },
    ])
    expect(settleToolCalls(slots).map((c) => c.id)).toEqual(['call_0', 'call_1'])
  })
})
