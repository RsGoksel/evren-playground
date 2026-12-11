import type { AttachedFile, ChatMessage, EvrenModel, Settings } from './types'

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

const EFFORT_ORDER = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']

/**
 * Karşılaştırmadaki ortak ayarlar için yeteneklerin birleşimi: bir ayar en az bir modelde
 * destekleniyorsa açılır. İstek gövdesi yine her model için ayrı kurulur (buildChatBody),
 * desteklemeyen modele o ayar gönderilmez.
 */
export function mergeModels(list: EvrenModel[], learned: Record<string, string[]> = {}): EvrenModel | undefined {
  if (!list.length) return undefined
  const any = (k: 'thinking' | 'reasoning_effort' | 'vision' | 'tools' | 'response_format' | 'seed' | 'top_k' | 'stop') =>
    list.some((m) => Boolean(m.capabilities?.[k]))
  const efforts = [...new Set(list.flatMap((m) => effortOptions(m, learned)))].sort(
    (a, b) => (EFFORT_ORDER.indexOf(a) + 1 || 99) - (EFFORT_ORDER.indexOf(b) + 1 || 99),
  )
  const windows = list.map((m) => m.context_length).filter((n): n is number => typeof n === 'number' && n > 0)
  const outputs = list.map((m) => m.default_max_output_tokens).filter((n): n is number => typeof n === 'number' && n > 0)
  return {
    id: list.map((m) => m.id).join(' + '),
    context_length: windows.length ? Math.min(...windows) : null,
    default_max_output_tokens: outputs.length ? Math.max(...outputs) : null,
    capabilities: {
      thinking: any('thinking'),
      reasoning_effort: any('reasoning_effort'),
      reasoning_effort_values: efforts.length ? efforts : null,
      vision: any('vision'),
      tools: any('tools'),
      response_format: any('response_format'),
      seed: any('seed'),
      top_k: any('top_k'),
      stop: any('stop'),
    },
  }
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
    outputFormat: 'text',
    jsonSchema: '',
    tools: '',
    toolsEnabled: false,
  }
}

/**
 * Eski sürümlerde kaydedilmiş ayarları güncel biçime tamamlar (eksik alanlar varsayılandan gelir).
 * 1.1 ve öncesindeki jsonMode: true, outputFormat: 'json_object' olur.
 */
export function normalizeSettings(raw: Partial<Settings> & { jsonMode?: boolean } | null | undefined): Settings {
  const base = defaultSettings(raw?.model ?? 'glm-5.3')
  if (!raw) return base
  const { jsonMode, ...rest } = raw
  const merged: Settings = { ...base, ...rest }
  if (raw.outputFormat === undefined && jsonMode) merged.outputFormat = 'json_object'
  return merged
}

type ApiContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
export interface ApiToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}
export interface ApiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string | ApiContentPart[] | null
  tool_calls?: ApiToolCall[]
  tool_call_id?: string
}

/** JSON metnini çözer; boş metin için null, geçersiz JSON için hata mesajı döner. */
export function parseJsonText(text: string): { value: unknown; error: string | null } {
  if (!text.trim()) return { value: null, error: null }
  try {
    return { value: JSON.parse(text), error: null }
  } catch (e) {
    return { value: null, error: e instanceof Error ? e.message : 'Geçersiz JSON' }
  }
}

export interface ToolDefinition {
  type: 'function'
  function: { name: string; description?: string; parameters?: unknown }
}

/**
 * Araç tanımlarını doğrular. Hem tam OpenAI biçimini ({type, function}) hem de yalın
 * {name, description, parameters} nesnelerini kabul eder.
 */
export function parseTools(text: string): { tools: ToolDefinition[]; error: string | null } {
  const { value, error } = parseJsonText(text)
  if (error) return { tools: [], error: `Araç tanımı geçerli JSON değil: ${error}` }
  if (value === null) return { tools: [], error: null }
  const list = Array.isArray(value) ? value : [value]
  const tools: ToolDefinition[] = []
  for (const item of list) {
    const fn = (item && typeof item === 'object' && 'function' in item ? (item as { function: unknown }).function : item) as Record<string, unknown> | null
    if (!fn || typeof fn !== 'object' || typeof fn.name !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(fn.name)) {
      return { tools: [], error: 'Her araçta harf, rakam, _ ve - içeren bir "name" olmalı.' }
    }
    tools.push({ type: 'function', function: { name: fn.name, description: typeof fn.description === 'string' ? fn.description : undefined, parameters: fn.parameters ?? { type: 'object', properties: {} } } })
  }
  return { tools, error: null }
}

/** JSON şemasını response_format için hazırlar; şema bir nesne olmalı. */
export function parseSchema(text: string): { schema: Record<string, unknown> | null; error: string | null } {
  const { value, error } = parseJsonText(text)
  if (error) return { schema: null, error: `Şema geçerli JSON değil: ${error}` }
  if (value === null) return { schema: null, error: 'Şema boş.' }
  if (typeof value !== 'object' || Array.isArray(value)) return { schema: null, error: 'Şema bir JSON nesnesi olmalı.' }
  return { schema: value as Record<string, unknown>, error: null }
}

/** Ön istem (bütün sohbetler) sohbetin kendi sistem talimatından önce gelir. */
export function withPrePrompt(settings: Settings, prePrompt: string): Settings {
  const system = [prePrompt.trim(), settings.system.trim()].filter(Boolean).join('\n\n')
  return system === settings.system ? settings : { ...settings, system }
}

/** Dosyayı, içindeki en uzun ` dizisinden uzun bir çitle kod bloğuna koyar; içerik bloğu bozamaz. */
export function fileBlock(file: AttachedFile): string {
  const longest = Math.max(2, ...(file.text.match(/`+/g) ?? []).map((s) => s.length))
  const fence = '`'.repeat(longest + 1)
  const ext = /\.([A-Za-z0-9]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? ''
  return `Ek dosya: ${file.name}\n${fence}${ext}\n${file.text.replace(/\n$/, '')}\n${fence}`
}

/** Mesajın modele giden metni: yazılan metin ve ekli dosyalar. */
export function messageText(m: ChatMessage): string {
  return [m.content, ...(m.files ?? []).map(fileBlock)].filter(Boolean).join('\n\n')
}

/**
 * Sıkıştırılmış mesajlar isteğe gitmez. Geçerli özet, sistem talimatının sonuna eklenir; böylece
 * kullanıcı/asistan sırası bozulmaz (bazı modeller art arda iki kullanıcı mesajını kabul etmez).
 */
export function requestParts(system: string, messages: ChatMessage[]): { system: string; messages: ChatMessage[] } {
  const live = messages.filter((m) => !m.compacted && !m.pending && !m.error)
  const summaries = live.filter((m) => m.summary && m.content.trim()).map((m) => `Bu sohbetin önceki bölümünün özeti:\n${m.content.trim()}`)
  return { system: [system.trim(), ...summaries].filter(Boolean).join('\n\n'), messages: live.filter((m) => !m.summary) }
}

/** Arayüz mesajlarını API biçimine çevirir. Düşünme metni geri gönderilmez; görseller yalnız görsel destekleyen modele gider. */
export function toApiMessages(systemText: string, all: ChatMessage[], vision: boolean): ApiMessage[] {
  const out: ApiMessage[] = []
  const { system, messages } = requestParts(systemText, all)
  if (system) out.push({ role: 'system', content: system })
  for (const m of messages) {
    if (m.role === 'tool') {
      out.push({ role: 'tool', tool_call_id: m.toolCallId ?? '', content: m.content })
      continue
    }
    if (m.role === 'assistant' && m.toolCalls?.length) {
      out.push({
        role: 'assistant',
        content: m.content || null,
        tool_calls: m.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.arguments } })),
      })
      continue
    }
    const text = m.role === 'user' ? messageText(m) : m.content
    if (m.role === 'user' && vision && m.images?.length) {
      out.push({
        role: 'user',
        content: [
          ...(text ? [{ type: 'text' as const, text }] : []),
          ...m.images.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
        ],
      })
    } else {
      out.push({ role: m.role, content: text })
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
  if (caps.response_format && settings.outputFormat === 'json_object') body.response_format = { type: 'json_object' }
  if (caps.response_format && settings.outputFormat === 'json_schema') {
    const { schema } = parseSchema(settings.jsonSchema)
    if (schema) body.response_format = { type: 'json_schema', json_schema: { name: 'yanit', strict: true, schema } }
  }
  if (caps.tools && settings.toolsEnabled) {
    const { tools, error } = parseTools(settings.tools)
    if (!error && tools.length) body.tools = tools
  }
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
  field: 'maxTokens' | 'effort' | 'context' | 'schema' | 'tools'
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
  if (caps.response_format && settings.outputFormat === 'json_schema') {
    const { error } = parseSchema(settings.jsonSchema)
    if (error) out.push({ field: 'schema', text: `${error} Düzeltilene kadar şema gönderilmez.` })
  }
  if (caps.tools && settings.toolsEnabled) {
    const { tools, error } = parseTools(settings.tools)
    if (error) out.push({ field: 'tools', text: `${error} Düzeltilene kadar araçlar gönderilmez.` })
    else if (!tools.length) out.push({ field: 'tools', text: 'Araç tanımı yok; en az bir fonksiyon ekleyin.' })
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
export function contextBreakdown(
  settings: Settings,
  model: EvrenModel | undefined,
  messages: ChatMessage[],
  draft: string,
  exactTotal: number | null = null,
): ContextBreakdown {
  messages = messages.filter((m) => !m.compacted)
  const window = model?.context_length ?? 0
  const system = estimateTokens(settings.system)
  let history = 0
  let exact = false
  let lastExactIndex = -1
  for (let i = messages.length - 1; i >= 0; i--) {
    const s = messages[i].stats
    if (messages[i].role === 'assistant' && s?.promptTokens !== undefined && !messages[i].error && !messages[i].summary) {
      const answer = (s.completionTokens ?? 0) - (s.reasoningTokens ?? 0)
      history = Math.max(0, s.promptTokens - system) + Math.max(0, answer)
      lastExactIndex = i
      exact = true
      break
    }
  }
  for (let i = lastExactIndex + 1; i < messages.length; i++) {
    if (!messages[i].pending) history += estimateTokens(messageText(messages[i]))
  }
  const draftTokens = estimateTokens(draft)
  if (exactTotal !== null) {
    // POST /v1/responses/input_tokens sonucu: toplam kesin, parçalar tahmin oranında bölünür.
    const est = system + history + draftTokens
    const k = est > 0 ? exactTotal / est : 0
    const sys = Math.round(system * k)
    const dr = Math.round(draftTokens * k)
    return { system: sys, history: Math.max(0, exactTotal - sys - dr), draft: dr, reserve: settings.maxTokens, window, exact: true }
  }
  return { system, history, draft: draftTokens, reserve: settings.maxTokens, window, exact }
}
