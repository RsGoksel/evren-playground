import { createSSEParser } from './sse'
import type { EvrenModel, Quota, RateHeaders, ToolCall, Usage } from './types'

/** Tarayıcı EVREN'e aynı kaynaktaki yerel iletici üzerinden gider (bkz. vite.config.ts, server.mjs). */
export const API_BASE = '/evren/v1'
export const PUBLIC_API_BASE = 'https://evren-llmapi.ssyz.org.tr/v1'

export class EvrenError extends Error {
  readonly status: number
  readonly code?: string
  readonly requiredTermsVersion?: number
  readonly requestId?: string

  constructor(status: number, message: string, extra: { code?: string; requiredTermsVersion?: number; requestId?: string } = {}) {
    super(message)
    this.name = 'EvrenError'
    this.status = status
    this.code = extra.code
    this.requiredTermsVersion = extra.requiredTermsVersion
    this.requestId = extra.requestId
  }

  get termsRequired(): boolean {
    return this.code === 'terms_not_accepted'
  }
}

export async function toError(res: Response): Promise<EvrenError> {
  const requestId = res.headers.get('x-request-id') ?? undefined
  let text = ''
  try {
    text = await res.text()
    const body = JSON.parse(text) as {
      error?: { message?: string; code?: string; evren?: { required_terms_version?: number } }
    }
    const err = body.error ?? {}
    return new EvrenError(res.status, err.message ?? `HTTP ${res.status}`, {
      code: err.code,
      requiredTermsVersion: err.evren?.required_terms_version,
      requestId,
    })
  } catch {
    return new EvrenError(res.status, text.slice(0, 300) || `HTTP ${res.status}`, { requestId })
  }
}

function authHeaders(key: string, json = false): HeadersInit {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` }
  if (json) headers['Content-Type'] = 'application/json'
  return headers
}

async function getJson<T>(key: string, path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(API_BASE + path, { headers: authHeaders(key), signal })
  if (!res.ok) throw await toError(res)
  return (await res.json()) as T
}

export async function listModels(key: string): Promise<EvrenModel[]> {
  const body = await getJson<{ data: EvrenModel[] }>(key, '/models')
  return body.data
}

export function getQuota(key: string, model?: string): Promise<Quota> {
  return getJson<Quota>(key, model ? `/quota?model=${encodeURIComponent(model)}` : '/quota')
}

export interface TermsStatus {
  current_version: number
  accepted: boolean
}

export function getTermsStatus(key: string): Promise<TermsStatus> {
  return getJson<TermsStatus>(key, '/terms/status')
}

export async function getTermsText(key: string): Promise<string> {
  const body = await getJson<{ content?: string; text?: string }>(key, '/terms/text')
  return body.content ?? body.text ?? ''
}

export async function acceptTerms(key: string, version: number): Promise<void> {
  const res = await fetch(API_BASE + '/terms/accept', {
    method: 'POST',
    headers: authHeaders(key, true),
    body: JSON.stringify({ version }),
  })
  if (!res.ok) throw await toError(res)
}

export function readRateHeaders(headers: Headers): RateHeaders {
  const num = (name: string) => {
    const value = headers.get(name)
    return value === null ? undefined : Number(value)
  }
  return {
    dailyRemaining: num('x-evren-daily-remaining-tokens'),
    dailyLimit: num('x-evren-daily-limit-tokens'),
    creditsRemaining: headers.get('x-evren-credits-remaining') ?? undefined,
    routedModel: headers.get('x-evren-routed-model') ?? undefined,
    requestId: headers.get('x-evren-request-id') ?? headers.get('x-request-id') ?? undefined,
  }
}

export interface StreamHandlers {
  onHeaders?(rate: RateHeaders): void
  onContent(text: string): void
  onReasoning(text: string): void
  /** Araç çağrıları parça parça gelir; her parçada o ana kadarki tam liste verilir. */
  onToolCalls?(calls: ToolCall[]): void
  onUsage?(usage: Usage): void
  onFinish?(reason: string | null): void
}

interface ToolCallDelta {
  index?: number
  id?: string
  function?: { name?: string; arguments?: string }
}

interface ChunkDelta {
  content?: string | null
  reasoning?: string | null
  reasoning_content?: string | null
  tool_calls?: ToolCallDelta[]
}

/**
 * OpenAI akışındaki tool_calls parçalarını index'e göre yuvalarda biriktirir. Dizi akış boyunca
 * sıkıştırılmaz (index 1'den başlasa da yuvalar kaymaz). index'siz parça, kimlik ya da ad
 * taşımıyorsa son çağrının devamıdır.
 */
export function mergeToolCallDeltas(slots: (ToolCall | undefined)[], deltas: ToolCallDelta[]): (ToolCall | undefined)[] {
  const next = slots.map((c) => (c ? { ...c } : c))
  for (const d of deltas) {
    const starts = Boolean(d.id || d.function?.name)
    const i = d.index ?? (starts || !next.length ? next.length : next.length - 1)
    const call = (next[i] ??= { id: '', name: '', arguments: '' })
    if (d.id) call.id = d.id
    if (d.function?.name) call.name += d.function.name
    if (d.function?.arguments) call.arguments += d.function.arguments
  }
  return next
}

/** Yuvaları listeye çevirir; kimliği gelmeyen çağrıya yerel kimlik verir (sonuç bu kimlikle geri gönderilir). */
export function settleToolCalls(slots: (ToolCall | undefined)[]): ToolCall[] {
  return slots.flatMap((c, i) => (c ? [{ ...c, id: c.id || `call_${i}` }] : []))
}

interface Chunk {
  choices?: { delta?: ChunkDelta; finish_reason?: string | null }[]
  usage?: Usage | null
  error?: { message?: string }
}

/**
 * Akışlı sohbet isteği. Düşünme metni delta.reasoning veya delta.reasoning_content ile gelir.
 * base: tarayıcıda yerel iletici; VS Code eklentisi EVREN'e doğrudan gider.
 */
export async function streamChat(
  key: string,
  body: Record<string, unknown>,
  handlers: StreamHandlers,
  signal?: AbortSignal,
  base: string = API_BASE,
): Promise<void> {
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: authHeaders(key, true),
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) throw await toError(res)
  handlers.onHeaders?.(readRateHeaders(res.headers))
  if (!res.body) throw new EvrenError(res.status, 'Yanıt gövdesi boş geldi.')

  let streamError: string | null = null
  let toolSlots: (ToolCall | undefined)[] = []
  const parser = createSSEParser((data) => {
    if (data === '[DONE]') return
    let chunk: Chunk
    try {
      chunk = JSON.parse(data) as Chunk
    } catch {
      return
    }
    if (chunk.error) {
      streamError = chunk.error.message ?? 'Akış sırasında servis hatası bildirildi.'
      return
    }
    for (const choice of chunk.choices ?? []) {
      const delta = choice.delta ?? {}
      const reasoning = delta.reasoning ?? delta.reasoning_content
      if (reasoning) handlers.onReasoning(reasoning)
      if (delta.content) handlers.onContent(delta.content)
      if (delta.tool_calls?.length) {
        toolSlots = mergeToolCallDeltas(toolSlots, delta.tool_calls)
        handlers.onToolCalls?.(settleToolCalls(toolSlots))
      }
      if (choice.finish_reason) handlers.onFinish?.(choice.finish_reason)
    }
    if (chunk.usage) handlers.onUsage?.(chunk.usage)
  })

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    parser.push(value)
  }
  parser.flush()
  if (streamError) throw new EvrenError(502, streamError)
}

/** POST /v1/responses/input_tokens: ücretsiz, günlük kotaya yazılmaz; modelin kendi tokenizer'ıyla sayar. */
export async function countInputTokens(
  key: string,
  body: { model: string; instructions?: string; input: { role: string; content: string }[] },
  signal?: AbortSignal,
): Promise<number> {
  const res = await fetch(API_BASE + '/responses/input_tokens', {
    method: 'POST',
    headers: authHeaders(key, true),
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) throw await toError(res)
  return ((await res.json()) as { input_tokens: number }).input_tokens
}

export interface OcrResult {
  model: string
  text: string
  pages?: { page: number; width: number; height: number; text: string; blocks?: { bbox: number[]; category?: string | null; text: string }[] | null }[] | null
}

/**
 * POST /v1/ocr (multipart): görsel ya da PDF olduğu gibi yüklenir, yeniden kodlanmaz.
 * layout açıkken her sayfa için piksel koordinatlı bloklar döner (29.11.2026'da iki modelde de denendi).
 */
export async function ocrFile(key: string, file: Blob, opts: { model: string; filename: string; layout?: boolean }, signal?: AbortSignal): Promise<OcrResult> {
  const form = new FormData()
  form.append('model', opts.model)
  if (opts.layout) form.append('layout', 'true')
  form.append('file', file, opts.filename)
  const res = await fetch(API_BASE + '/ocr', { method: 'POST', headers: authHeaders(key), body: form, signal })
  if (!res.ok) throw await toError(res)
  return (await res.json()) as OcrResult
}

export const TTS_VOICES = ['ece', 'deniz', 'emre', 'kaan'] as const

/** POST /v1/audio/speech: metni sese çevirir (voxcpm2; sesler deniz, ece, emre, kaan). */
export async function speech(
  key: string,
  body: { model: string; input: string; voice: string; response_format?: 'mp3' | 'wav'; speed?: number; instructions?: string; seed?: number },
  signal?: AbortSignal,
): Promise<Blob> {
  const res = await fetch(API_BASE + '/audio/speech', { method: 'POST', headers: authHeaders(key, true), body: JSON.stringify(body), signal })
  if (!res.ok) throw await toError(res)
  return await res.blob()
}

/**
 * POST /v1/audio/transcriptions (multipart): sesi metne çevirir. qwen3-asr-1.7b json, text ve srt
 * verir; verbose_json ve diarized_json'u reddeder (29.11.2026). Tarayıcı kaydı (webm/opus) kabul edilir.
 */
export async function transcribe(
  key: string,
  file: Blob,
  opts: { model: string; filename: string; language?: string; prompt?: string; responseFormat?: 'json' | 'srt' },
  signal?: AbortSignal,
): Promise<string> {
  const form = new FormData()
  form.append('model', opts.model)
  form.append('file', file, opts.filename)
  if (opts.language) form.append('language', opts.language)
  if (opts.prompt) form.append('prompt', opts.prompt)
  form.append('response_format', opts.responseFormat ?? 'json')
  const res = await fetch(API_BASE + '/audio/transcriptions', { method: 'POST', headers: authHeaders(key), body: form, signal })
  if (!res.ok) throw await toError(res)
  if (opts.responseFormat === 'srt') return await res.text()
  return ((await res.json()) as { text?: string }).text ?? ''
}
