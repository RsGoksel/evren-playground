import { createSSEParser } from './sse'
import type { EvrenModel, Quota, RateHeaders, Usage } from './types'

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

async function toError(res: Response): Promise<EvrenError> {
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
  onUsage?(usage: Usage): void
  onFinish?(reason: string | null): void
}

interface ChunkDelta {
  content?: string | null
  reasoning?: string | null
  reasoning_content?: string | null
}

interface Chunk {
  choices?: { delta?: ChunkDelta; finish_reason?: string | null }[]
  usage?: Usage | null
  error?: { message?: string }
}

/** Akışlı sohbet isteği. Düşünme metni delta.reasoning veya delta.reasoning_content ile gelir. */
export async function streamChat(
  key: string,
  body: Record<string, unknown>,
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(API_BASE + '/chat/completions', {
    method: 'POST',
    headers: authHeaders(key, true),
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) throw await toError(res)
  handlers.onHeaders?.(readRateHeaders(res.headers))
  if (!res.body) throw new EvrenError(res.status, 'Yanıt gövdesi boş geldi.')

  let streamError: string | null = null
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
