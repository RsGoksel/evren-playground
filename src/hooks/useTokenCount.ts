import { useEffect, useRef, useState } from 'react'
import { countInputTokens } from '../lib/evren'
import { messageText } from '../lib/params'
import type { ChatMessage } from '../lib/types'

interface Args {
  apiKey: string | null
  model: string
  system: string
  messages: ChatMessage[]
  draft: string
  /** Sayım modeli desteklemiyorsa (auto, sohbet dışı görevler) false. */
  enabled: boolean
}

const cache = new Map<string, number>()

/**
 * Konuşmanın girdi token sayısını EVREN'in kendi tokenizer'ıyla sayar (POST /v1/responses/input_tokens;
 * ücretsiz, kotaya yazılmaz). Yazarken her tuşta değil, 700 ms durunca istek atar; sonuçlar önbelleğe alınır.
 * Görsel içeren konuşmalarda görseller sayılamadığı için null döner (arayüz tahmine düşer).
 */
export function useTokenCount({ apiKey, model, system, messages, draft, enabled }: Args): number | null {
  const [count, setCount] = useState<number | null>(null)
  const lastKey = useRef('')

  const settled = messages.filter((m) => !m.pending && !m.error)
  const hasImages = settled.some((m) => m.images?.length || m.imageCount) || settled.some((m) => m.role === 'tool' || m.toolCalls?.length)
  const input = settled.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: messageText(m) }))
  if (draft.trim()) input.push({ role: 'user', content: draft })
  const key = JSON.stringify([model, system, input])
  const active = Boolean(apiKey && enabled && !hasImages && input.length)

  useEffect(() => {
    if (!active || !apiKey) {
      setCount(null)
      return
    }
    lastKey.current = key
    const cached = cache.get(key)
    if (cached !== undefined) {
      setCount(cached)
      return
    }
    // Yeni sayım gelene kadar eski "kesin" sayı gösterilmez; ölçer tahmine döner.
    setCount(null)
    const controller = new AbortController()
    const timer = setTimeout(() => {
      countInputTokens(apiKey, { model, instructions: system.trim() || undefined, input }, controller.signal)
        .then((n) => {
          if (cache.size > 200) cache.clear()
          cache.set(key, n)
          if (lastKey.current === key) setCount(n)
        })
        .catch(() => {
          if (lastKey.current === key) setCount(null)
        })
    }, 700)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // key, model/system/input'un tamamını kapsar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active, apiKey])

  return active ? count : null
}
