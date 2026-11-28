import type { ChatMessage, EvrenModel, Settings } from './types'

/**
 * API, reasoning_effort için geçerli değerleri listelemiyor (reasoning_effort_values: null).
 * 28.11.2026 ölçümleri:
 * - glm-5.3 ve deepseek-v4.1-flash: none…max kabul eder; medium→high, minimal→low olarak eşlenir.
 * - qwen3.8-flash-next: yalnız none, low, medium, xhigh (varsayılan xhigh).
 * Bilinmeyen modellerde 400 hatasındaki listeden öğrenilir (parseEffortError).
 */
const KNOWN_EFFORT: Record<string, string[]> = {
  'glm-5.3': ['none', 'low', 'high', 'xhigh', 'max'],
  'deepseek-v4.1-flash': ['none', 'low', 'high', 'xhigh', 'max'],
  'qwen3.8-flash-next': ['none', 'low', 'medium', 'xhigh'],
}

/** Düşünen modellerde düşünme ve yanıt aynı max_tokens bütçesini paylaşır (EVREN belgesi: en az 2048). */
export const THINKING_MIN_TOKENS = 2048

export const CHAT_TASKS = new Set(['chat', 'vision_chat'])

export function isChatModel(model: EvrenModel): boolean {
  return CHAT_TASKS.has(model.task ?? 'chat')
}

export function effortOptions(model: EvrenModel | undefined, learned: Record<string, string[]> = {}): string[] {
  if (!model?.capabilities?.reasoning_effort) return []
  return (
    learned[model.id] ??
    (model.capabilities.reasoning_effort_values?.length ? model.capabilities.reasoning_effort_values : undefined) ??
    KNOWN_EFFORT[model.id] ??
    ['low', 'medium', 'high']
  )
}

/** "Supported types are xhigh (default), medium, and low." ya da "yalnız şunları kabul ediyor: a, b" metninden değerleri çıkarır. */
export function parseEffortError(message: string): string[] | null {
  const match =
    /Supported types are ([^.]+)/i.exec(message) ?? /kabul ediyor:\s*([^.\n]+)/i.exec(message)
  if (!match) return null
  const values = match[1]
    .replace(/\(default\)|\(varsayılan\)/gi, '')
    .split(/,|\band\b|\bve\b/)
    .map((v) => v.trim().replace(/^['"`]|['"`]$/g, ''))
    .filter((v) => /^[a-z]+$/.test(v))
  return values.length ? ['none', ...values.filter((v) => v !== 'none')] : null
}

export function maxOutputFor(model: EvrenModel | undefined): number {
  return model?.default_max_output_tokens ?? 16384
}

export function defaultSettings(modelId = 'glm-5.3'): Settings {
  return {
    model: modelId,
    system: '',
    temperature: null,
    topP: null,
    topK: null,
    presencePenalty: null,
    frequencyPenalty: null,
    maxTokens: 4096,
    thinking: 'default',
    effort: null,
    seed: null,
    stop: [],
    jsonMode: false,
  }
}

type ApiContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
export interface ApiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | ApiContentPart[]
}

/** Arayüz mesajlarını API biçimine çevirir. Düşünme metni geri gönderilmez; görseller yalnız görsel destekleyen modele gider. */
export function toApiMessages(system: string, messages: ChatMessage[], vision: boolean): ApiMessage[] {
  const out: ApiMessage[] = []
  if (system.trim()) out.push({ role: 'system', content: system })
  for (const m of messages) {
    if (m.pending || m.error) continue
    if (m.role === 'user' && vision && m.images?.length) {
      out.push({
        role: 'user',
        content: [
          ...(m.content ? [{ type: 'text' as const, text: m.content }] : []),
          ...m.images.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
        ],
      })
    } else {
      out.push({ role: m.role, content: m.content })
    }
  }
  return out
}

/** Seçili modelin desteklediği parametrelerle istek gövdesini kurar; desteklenmeyenleri göndermez. */
export function buildChatBody(
  settings: Settings,
  model: EvrenModel | undefined,
  messages: ChatMessage[],
  opts: { stream?: boolean; learnedEffort?: Record<string, string[]> } = {},
): Record<string, unknown> {
  const caps = model?.capabilities ?? {}
  const stream = opts.stream ?? true
  const body: Record<string, unknown> = {
    model: settings.model,
    messages: toApiMessages(settings.system, messages, Boolean(caps.vision)),
    max_tokens: settings.maxTokens,
  }
  if (stream) {
    body.stream = true
    body.stream_options = { include_usage: true }
  }
  if (settings.temperature !== null) body.temperature = settings.temperature
  if (settings.topP !== null) body.top_p = settings.topP
  if (settings.topK !== null && caps.top_k) body.top_k = settings.topK
  if (settings.presencePenalty !== null) body.presence_penalty = settings.presencePenalty
  if (settings.frequencyPenalty !== null) body.frequency_penalty = settings.frequencyPenalty
  if (settings.seed !== null && caps.seed) body.seed = settings.seed
  const stop = settings.stop.filter((s) => s.length > 0).slice(0, 4)
  if (stop.length && caps.stop) body.stop = stop
  if (settings.jsonMode && caps.response_format) body.response_format = { type: 'json_object' }
  if (caps.thinking) {
    if (settings.thinking === 'off') {
      body.thinking = false
    } else {
      if (settings.thinking === 'on') body.thinking = true
      const allowed = effortOptions(model, opts.learnedEffort)
      if (settings.effort && allowed.includes(settings.effort)) body.reasoning_effort = settings.effort
    }
  }
  return body
}

export interface ParamWarning {
  field: 'maxTokens' | 'effort' | 'context'
  text: string
}

export function paramWarnings(settings: Settings, model: EvrenModel | undefined, contextUsed = 0): ParamWarning[] {
  const out: ParamWarning[] = []
  const caps = model?.capabilities ?? {}
  if (caps.thinking && settings.thinking !== 'off' && settings.maxTokens < THINKING_MIN_TOKENS) {
    out.push({
      field: 'maxTokens',
      text: `Düşünme açıkken çıktı sınırı en az ${THINKING_MIN_TOKENS} olmalı; model bütçeyi düşünürken bitirirse yanıt boş gelir.`,
    })
  }
  if (settings.maxTokens > maxOutputFor(model)) {
    out.push({ field: 'maxTokens', text: `Bu modelin varsayılan en büyük çıktısı ${maxOutputFor(model)} token.` })
  }
  const window = model?.context_length ?? 0
  if (window && contextUsed + settings.maxTokens > window) {
    out.push({ field: 'context', text: 'Geçmiş ve çıktı sınırı birlikte modelin bağlam penceresini aşıyor.' })
  }
  return out
}

/** Kaba token tahmini (Türkçe metinde ~3,5 karakter/token). Kesin sayı yanıtın usage alanından gelir. */
export function estimateTokens(text: string): number {
  return text ? Math.ceil(text.length / 3.5) : 0
}

export interface ContextBreakdown {
  system: number
  history: number
  draft: number
  reserve: number
  window: number
  exact: boolean
}

/**
 * Bağlam şeridinin parçaları. Son yanıttan sonra geçmişin kesin büyüklüğü
 * (prompt_tokens + yanıtın düşünme dışı kısmı) bilinir; sonrası tahmindir.
 */
export function contextBreakdown(settings: Settings, model: EvrenModel | undefined, messages: ChatMessage[], draft: string): ContextBreakdown {
  const window = model?.context_length ?? 0
  const system = estimateTokens(settings.system)
  let history = 0
  let exact = false
  let lastExactIndex = -1
  for (let i = messages.length - 1; i >= 0; i--) {
    const s = messages[i].stats
    if (messages[i].role === 'assistant' && s?.promptTokens !== undefined && !messages[i].error) {
      const answer = (s.completionTokens ?? 0) - (s.reasoningTokens ?? 0)
      history = Math.max(0, s.promptTokens - system) + Math.max(0, answer)
      lastExactIndex = i
      exact = true
      break
    }
  }
  for (let i = lastExactIndex + 1; i < messages.length; i++) {
    if (!messages[i].pending) history += estimateTokens(messages[i].content)
  }
  return { system, history, draft: estimateTokens(draft), reserve: settings.maxTokens, window, exact }
}
