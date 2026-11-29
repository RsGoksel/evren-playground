// EVREN LLM API'nin bu arayüzde kullanılan alanları. Kaynak: GET /v1/models, /v1/quota ve
// akışlı /v1/chat/completions yanıtları (28.11.2026'da gözlemlendi).

export interface ModelCaps {
  tools?: boolean
  thinking?: boolean
  reasoning_effort?: boolean
  reasoning_effort_values?: string[] | null
  reasoning_effort_aliases?: Record<string, string> | null
  vision?: boolean
  max_images_per_request?: number | null
  video?: boolean
  response_format?: boolean
  seed?: boolean
  top_k?: boolean
  stop?: boolean
}

export interface ModelPricing {
  prompt_token_price?: number
  completion_token_price?: number
  currency?: string
  free_until?: string | null
}

export interface EvrenModel {
  id: string
  task?: string
  modalities?: string[]
  context_length?: number | null
  default_max_output_tokens?: number | null
  capabilities?: ModelCaps
  pricing?: ModelPricing
  source_model?: string | null
  license?: string | null
  precision?: string | null
}

export interface Quota {
  used_tokens: number
  cap: number
  window_minutes: number
  reset_at: string
  usage_ratio: number
  level: string
  held_cr: string
  remaining_cr: string
  daily_used_tokens: number
  daily_limit_tokens: number
  daily_remaining_tokens: number
  daily_reset_at: string
  concurrent_requests: number
  concurrency_limit: number
  model?: string
  model_concurrent_requests?: number
  model_concurrency_limit?: number
  fair_share_active?: boolean
}

export interface Usage {
  prompt_tokens?: number
  completion_tokens?: number
  total_tokens?: number
  prompt_tokens_details?: { cached_tokens?: number }
  completion_tokens_details?: { reasoning_tokens?: number }
  evren?: { credits_held_cr?: string; credits_charged_cr?: string }
}

/** Yanıt başlıklarından okunan kota ve yönlendirme bilgisi. */
export interface RateHeaders {
  dailyRemaining?: number
  dailyLimit?: number
  creditsRemaining?: string
  routedModel?: string
  requestId?: string
}

export type ThinkingMode = 'default' | 'on' | 'off'

export interface Settings {
  model: string
  system: string
  /** null: model varsayılanı; parametre istekte gönderilmez. */
  temperature: number | null
  topP: number | null
  topK: number | null
  presencePenalty: number | null
  frequencyPenalty: number | null
  maxTokens: number
  thinking: ThinkingMode
  effort: string | null
  seed: number | null
  stop: string[]
  jsonMode: boolean
}

export interface MessageStats {
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  cachedTokens?: number
  ms: number
  ttftMs?: number
  tokensPerSec?: number
  model: string
  routedModel?: string
  finishReason?: string | null
  creditsCharged?: string
  requestId?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  /** data: URI görseller. localStorage'a değil IndexedDB'ye yazılır (bkz. imageStore.ts). */
  images?: string[]
  /** Kayıtta görsellerin yerini tutar; IndexedDB'den geri yüklenemezse arayüz bunu bildirir. */
  imageCount?: number
  stats?: MessageStats
  error?: string
  pending?: boolean
}

export interface Chat {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
  settings: Settings
}
