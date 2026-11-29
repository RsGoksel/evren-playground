import { useState } from 'react'
import { fmtCR } from '../lib/cost'
import { distinctRoute, fmtInt, fmtSeconds } from '../lib/format'
import type { ChatMessage, MessageStats, ToolCall } from '../lib/types'
import { Icon } from './Icon'

// Sohbet dökümü ve karşılaştırma sütunlarında ortak kullanılan yanıt parçaları.

export interface ToolResult {
  callId: string
  name: string
  content: string
}

export function Stats({ stats }: { stats: MessageStats }) {
  const items: [string, string][] = []
  if (stats.promptTokens !== undefined) items.push(['Girdi', `${fmtInt(stats.promptTokens)} token`])
  if (stats.cachedTokens) items.push(['Önbellekten', fmtInt(stats.cachedTokens)])
  if (stats.completionTokens !== undefined) items.push(['Çıktı', `${fmtInt(stats.completionTokens)} token`])
  if (stats.reasoningTokens) items.push(['Düşünme', `${fmtInt(stats.reasoningTokens)} token`])
  if (stats.ttftMs !== undefined) items.push(['İlk token', fmtSeconds(stats.ttftMs)])
  if (stats.tokensPerSec !== undefined) items.push(['Hız', `${fmtInt(Math.round(stats.tokensPerSec))} token/sn`])
  items.push(['Süre', fmtSeconds(stats.ms)])
  const routed = distinctRoute(stats.model, stats.routedModel)
  if (routed) items.push(['Çalışan model', routed])
  if (stats.creditsCharged !== undefined) items.push(['Maliyet', fmtCR(Number(stats.creditsCharged) || 0)])
  return (
    <dl className="stats">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Thinking({ message }: { message: ChatMessage }) {
  if (!message.reasoning) return null
  const tokens = message.stats?.reasoningTokens
  return (
    <details className="thinking" open={message.pending && !message.content}>
      <summary>
        Düşünme
        <span>{tokens ? `${fmtInt(tokens)} token` : message.pending ? 'sürüyor' : ''}</span>
      </summary>
      <div className="thinking__body">{message.reasoning}</div>
    </details>
  )
}

export function finishNotice(m: ChatMessage): string | null {
  const reason = m.stats?.finishReason
  if (reason === 'length') {
    return m.content.trim()
      ? 'Yanıt çıktı sınırına ulaştığı için yarıda kesildi. Ayarlar panelinden çıktı sınırını artırın.'
      : 'Model bütün bütçeyi düşünürken harcadı ve yanıt yazamadı. Çıktı sınırını artırın ya da eforu düşürün.'
  }
  if (reason === 'content_filter') return 'Yanıt EVREN içerik filtresi tarafından durduruldu.'
  if (reason === 'stopped') return 'Yanıtı siz durdurdunuz.'
  return null
}

export function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

/**
 * Modelin istediği fonksiyon çağrıları. awaiting iken her çağrıya sonuç kutusu açılır
 * (AI Studio'daki gibi sonucu kullanıcı yazar); karşılaştırmada yalnız gösterilir.
 */
export function ToolCalls({
  calls,
  awaiting = false,
  busy = false,
  onSubmit,
}: {
  calls: ToolCall[]
  awaiting?: boolean
  busy?: boolean
  onSubmit?: (results: ToolResult[]) => void
}) {
  const [values, setValues] = useState<Record<string, string>>({})
  const ready = calls.every((c) => (values[c.id] ?? '').trim())
  return (
    <div className="toolcalls">
      {calls.map((c) => (
        <div className="toolcall" key={c.id || c.name}>
          <div className="toolcall__head">
            <Icon name="code" size={14} /> <strong>{c.name || 'araç'}</strong> çağrıldı
          </div>
          <pre className="toolcall__args">{prettyJson(c.arguments) || '{}'}</pre>
          {awaiting && (
            <textarea
              className="field code-field"
              rows={3}
              aria-label={`${c.name} sonucu`}
              placeholder='Aracın döndüğü sonuç, ör. {"derece": 12, "durum": "yağmurlu"}'
              value={values[c.id] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [c.id]: e.target.value }))}
            />
          )}
        </div>
      ))}
      {awaiting && onSubmit && (
        <button
          type="button"
          className="btn btn--primary btn--small"
          disabled={busy || !ready}
          onClick={() => onSubmit(calls.map((c) => ({ callId: c.id, name: c.name, content: values[c.id].trim() })))}
        >
          {calls.length > 1 ? 'Sonuçları gönder' : 'Sonucu gönder'}
        </button>
      )}
    </div>
  )
}

export function CopyButton({ text, label = 'Kopyala' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="btn btn--ghost btn--small"
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      <Icon name="copy" size={15} /> {copied ? 'Kopyalandı' : label}
    </button>
  )
}
