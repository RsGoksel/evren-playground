import { streamChat } from './evren'
import type { MessageStats, RateHeaders, ToolCall, Usage } from './types'

// Akışlı bir yanıtı çalıştırır ve süre/token istatistiklerini toplar. Sohbet de karşılaştırma
// görünümü de bunu kullanır; böylece iki yerde ölçülen değerler aynı anlama gelir.

export interface Snapshot {
  content: string
  reasoning: string
  toolCalls: ToolCall[]
}

export interface RunHandlers {
  onHeaders?(rate: RateHeaders): void
  /** İlk içerik, düşünme ya da araç çağrısı parçası geldiğinde; performance.now() zamanıyla. */
  onFirstToken?(at: number): void
  /** Akış sırasında kare başına en çok bir kez. Hata olursa son durum da bildirilir; başarıda son durum dönüş değerindedir. */
  onUpdate(snapshot: Snapshot): void
}

export interface RunOutcome {
  snapshot: Snapshot
  stats: MessageStats
  usage?: Usage
}

/**
 * Durdurulursa (signal) o ana kadarki yanıtla döner ve finishReason 'stopped' olur.
 * Başka bir hatada son durumu onUpdate ile bildirip hatayı fırlatır.
 */
export async function runCompletion(
  apiKey: string,
  body: Record<string, unknown>,
  model: string,
  handlers: RunHandlers,
  signal: AbortSignal,
): Promise<RunOutcome> {
  const t0 = performance.now()
  let tFirst: number | undefined
  const snap: Snapshot = { content: '', reasoning: '', toolCalls: [] }
  let usage: Usage | undefined
  let finish: string | null = null
  let headers: RateHeaders = {}
  let frame = 0

  const flush = () => {
    frame = 0
    handlers.onUpdate({ ...snap })
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(flush)
  }
  const first = () => {
    if (tFirst !== undefined) return
    tFirst = performance.now()
    handlers.onFirstToken?.(tFirst)
  }

  try {
    await streamChat(
      apiKey,
      body,
      {
        onHeaders: (h) => {
          headers = h
          handlers.onHeaders?.(h)
        },
        onContent: (t) => {
          first()
          snap.content += t
          schedule()
        },
        onReasoning: (t) => {
          first()
          snap.reasoning += t
          schedule()
        },
        onToolCalls: (calls) => {
          first()
          snap.toolCalls = calls
          schedule()
        },
        onUsage: (u) => {
          usage = u
        },
        onFinish: (r) => {
          finish = r
        },
      },
      signal,
    )
  } catch (err) {
    cancelAnimationFrame(frame)
    handlers.onUpdate({ ...snap })
    if (!signal.aborted) throw err
    finish = 'stopped'
  }
  cancelAnimationFrame(frame)

  const end = performance.now()
  const genSeconds = tFirst ? (end - tFirst) / 1000 : 0
  const completion = usage?.completion_tokens
  const stats: MessageStats = {
    model,
    ms: end - t0,
    ttftMs: tFirst ? tFirst - t0 : undefined,
    promptTokens: usage?.prompt_tokens,
    completionTokens: completion,
    reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens,
    cachedTokens: usage?.prompt_tokens_details?.cached_tokens,
    tokensPerSec: completion && genSeconds > 0.05 ? completion / genSeconds : undefined,
    routedModel: headers.routedModel ?? usage?.evren?.routed_model,
    finishReason: finish,
    creditsCharged: usage?.evren?.credits_charged_cr,
    creditsRemaining: usage?.evren?.credits_remaining_cr,
    requestId: headers.requestId,
  }
  return { snapshot: { ...snap }, stats, usage }
}

/** Anlık durumu mesaj alanlarına çevirir (boş araç listesi yazılmaz). */
export function snapshotPatch(s: Snapshot): { content: string; reasoning: string; toolCalls: ToolCall[] | undefined } {
  return { content: s.content, reasoning: s.reasoning, toolCalls: s.toolCalls.length ? s.toolCalls : undefined }
}
