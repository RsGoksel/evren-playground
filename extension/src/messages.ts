import type { ApiMessage } from '../../src/lib/params'

// VS Code sohbet mesajlarının EVREN (OpenAI) biçimine çevrilmesi. VS Code türlerinden bağımsızdır;
// provider.ts parçaları önce bu sade biçime indirger, böylece çeviri birim testleriyle sınanır.

export type Part =
  | { kind: 'text'; text: string }
  | { kind: 'image'; mimeType: string; data: Uint8Array }
  | { kind: 'toolCall'; id: string; name: string; input: unknown }
  | { kind: 'toolResult'; callId: string; text: string }

export interface SimpleMessage {
  role: 'user' | 'assistant' | 'system'
  parts: Part[]
}

function dataUri(mimeType: string, data: Uint8Array): string {
  return `data:${mimeType};base64,${Buffer.from(data).toString('base64')}`
}

/**
 * Araç sonuçları ayrı "tool" mesajları olur ve aynı mesajdaki metinden önce gelir (önceki asistan
 * çağrısına yanıt oldukları için). Görsel desteklemeyen modelde görsel yerine kısa bir not gönderilir.
 */
export function toApiMessages(messages: SimpleMessage[], vision: boolean): ApiMessage[] {
  const out: ApiMessage[] = []
  for (const m of messages) {
    let text = ''
    const images: string[] = []
    const calls: NonNullable<ApiMessage['tool_calls']> = []
    for (const p of m.parts) {
      if (p.kind === 'text') text += p.text
      else if (p.kind === 'image') {
        if (vision) images.push(dataUri(p.mimeType, p.data))
        else text += '\n[Görsel eklendi; bu model görsel almadığı için gönderilmedi.]'
      } else if (p.kind === 'toolCall') {
        calls.push({ id: p.id, type: 'function', function: { name: p.name, arguments: typeof p.input === 'string' ? p.input : JSON.stringify(p.input ?? {}) } })
      } else {
        out.push({ role: 'tool', tool_call_id: p.callId, content: p.text })
      }
    }
    if (m.role === 'assistant') {
      if (text || calls.length) out.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}) })
    } else if (images.length) {
      out.push({ role: 'user', content: [...(text ? [{ type: 'text' as const, text }] : []), ...images.map((url) => ({ type: 'image_url' as const, image_url: { url } }))] })
    } else if (text) {
      out.push({ role: m.role, content: text })
    }
  }
  return out
}

/** Modelin ürettiği argüman metni; çözülemezse boş nesne (VS Code araç girdisi nesne bekler). */
export function parseToolInput(args: string): object {
  try {
    const v: unknown = JSON.parse(args || '{}')
    return v && typeof v === 'object' ? (v as object) : {}
  } catch {
    return {}
  }
}
