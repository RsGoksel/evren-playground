import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runCompletion, snapshotPatch, type Snapshot } from './runner'

const encoder = new TextEncoder()

/** EVREN'in akış biçiminde sahte yanıt: her parça ayrı bir SSE olayı. */
function sseResponse(events: unknown[], headers: Record<string, string> = {}, opts: { hold?: boolean } = {}): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const e of events) controller.enqueue(encoder.encode(`data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`))
      if (!opts.hold) controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream', ...headers } })
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0) as unknown as number)
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
})
afterEach(() => vi.unstubAllGlobals())

describe('runCompletion', () => {
  it('içeriği, düşünmeyi ve istatistikleri toplar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseResponse(
          [
            { choices: [{ delta: { reasoning: 'Düşün' } }] },
            { choices: [{ delta: { content: 'Mer' } }] },
            { choices: [{ delta: { content: 'haba' }, finish_reason: 'stop' }] },
            {
              choices: [],
              usage: {
                prompt_tokens: 12,
                completion_tokens: 30,
                completion_tokens_details: { reasoning_tokens: 10 },
                evren: { credits_charged_cr: '0.002', credits_remaining_cr: '99.5', routed_model: 'glm-5.3' },
              },
            },
            '[DONE]',
          ],
          { 'x-evren-request-id': 'istek-1' },
        ),
      ),
    )
    const updates: Snapshot[] = []
    let first = 0
    const { snapshot, stats } = await runCompletion('anahtar', { model: 'auto' }, 'auto', { onUpdate: (s) => updates.push(s), onFirstToken: () => first++ }, new AbortController().signal)
    expect(snapshot).toEqual({ content: 'Merhaba', reasoning: 'Düşün', toolCalls: [] })
    expect(first).toBe(1)
    expect(updates.every((u) => 'Merhaba'.startsWith(u.content))).toBe(true)
    expect(stats).toMatchObject({
      model: 'auto',
      promptTokens: 12,
      completionTokens: 30,
      reasoningTokens: 10,
      finishReason: 'stop',
      creditsCharged: '0.002',
      creditsRemaining: '99.5',
      routedModel: 'glm-5.3',
      requestId: 'istek-1',
    })
    expect(stats.ttftMs).toBeGreaterThanOrEqual(0)
  })

  it('araç çağrılarını birleştirir', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseResponse([
          { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'hava', arguments: '{"se' } }] } }] },
          { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'hir":"Ankara"}' } }] }, finish_reason: 'tool_calls' }] },
        ]),
      ),
    )
    const { snapshot, stats } = await runCompletion('k', {}, 'glm-5.3', { onUpdate: () => {} }, new AbortController().signal)
    expect(snapshot.toolCalls).toEqual([{ id: 'c1', name: 'hava', arguments: '{"sehir":"Ankara"}' }])
    expect(snapshotPatch(snapshot).toolCalls).toHaveLength(1)
    expect(snapshotPatch({ content: '', reasoning: '', toolCalls: [] }).toolCalls).toBeUndefined()
    expect(stats.finishReason).toBe('tool_calls')
  })

  it('durdurulunca o ana kadarki yanıtla döner', async () => {
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        const res = sseResponse([{ choices: [{ delta: { content: 'Yarım' } }] }], {}, { hold: true })
        const reader = res.body!.getReader()
        // Durdurma sinyali gelince akış hata verir; gerçek fetch de böyle davranır.
        const stream = new ReadableStream<Uint8Array>({
          async pull(c) {
            const { value, done } = await reader.read()
            if (done) c.close()
            else c.enqueue(value)
          },
          start(c) {
            init.signal?.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')))
          },
        })
        setTimeout(() => controller.abort(), 20)
        return new Response(stream, { status: 200 })
      }),
    )
    const { snapshot, stats } = await runCompletion('k', {}, 'glm-5.3', { onUpdate: () => {} }, controller.signal)
    expect(snapshot.content).toBe('Yarım')
    expect(stats.finishReason).toBe('stopped')
  })

  it('servis hatasını son durumu bildirdikten sonra fırlatır', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'dolu', code: 'model_capacity_exhausted' } }), { status: 503 })))
    const onUpdate = vi.fn()
    await expect(runCompletion('k', {}, 'glm-5.3', { onUpdate }, new AbortController().signal)).rejects.toMatchObject({ status: 503, message: 'dolu' })
    expect(onUpdate).toHaveBeenCalledWith({ content: '', reasoning: '', toolCalls: [] })
  })
})
