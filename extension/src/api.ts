import { streamChat, toError, type StreamHandlers } from '../../src/lib/evren'
import type { EvrenModel, Quota } from '../../src/lib/types'

// Eklenti süreci EVREN'e doğrudan gider (tarayıcıdaki CORS sınırı burada yok).
export const EVREN_ORIGIN = 'https://evren-llmapi.ssyz.org.tr'
export const EVREN_BASE = `${EVREN_ORIGIN}/v1`

/** /v1/models liste fiyatı ile tahsilat oranı: 10.12.2026'da deepseek ve glm'de 2 kat ölçüldü. */
export const CHARGE_RATIO = 2

async function getJson<T>(key: string, path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(EVREN_BASE + path, { headers: { Authorization: `Bearer ${key}` }, signal })
  if (!res.ok) throw await toError(res)
  return (await res.json()) as T
}

export async function listModels(key: string, signal?: AbortSignal): Promise<EvrenModel[]> {
  return (await getJson<{ data: EvrenModel[] }>(key, '/models', signal)).data
}

export function getQuota(key: string, signal?: AbortSignal): Promise<Quota> {
  return getJson<Quota>(key, '/quota', signal)
}

export function chatStream(key: string, body: Record<string, unknown>, handlers: StreamHandlers, signal?: AbortSignal): Promise<void> {
  return streamChat(key, body, handlers, signal, EVREN_BASE)
}

/** 1 milyon girdi token'ının gerçek maliyeti (CR); fiyat yoksa null. */
export function inputPricePerMillion(model: EvrenModel): number | null {
  const p = model.pricing?.prompt_token_price
  return p ? p * 1e6 * CHARGE_RATIO : null
}
