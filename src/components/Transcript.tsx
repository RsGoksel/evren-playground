import { useEffect, useRef, useState } from 'react'
import { fmtInt, fmtSeconds } from '../lib/format'
import type { ChatMessage, MessageStats } from '../lib/types'
import { Icon, Mark } from './Icon'
import { LazyMarkdown as Markdown } from './LazyMarkdown'

const STARTERS = [
  'Bir YOLO modelini Kaggle T4 ile 12 saatlik oturumlara bölerek eğitmek için plan çıkar.',
  'Aşağıdaki Python fonksiyonunu açıklayıp iki birim testi yaz:\n\ndef parcala(toplam, sinir=11):\n    ...',
  'Bağlam penceresi ile çıktı sınırı arasındaki farkı örnekle anlat.',
]

function Stats({ stats }: { stats: MessageStats }) {
  const items: [string, string][] = []
  if (stats.promptTokens !== undefined) items.push(['Girdi', `${fmtInt(stats.promptTokens)} token`])
  if (stats.cachedTokens) items.push(['Önbellekten', fmtInt(stats.cachedTokens)])
  if (stats.completionTokens !== undefined) items.push(['Çıktı', `${fmtInt(stats.completionTokens)} token`])
  if (stats.reasoningTokens) items.push(['Düşünme', `${fmtInt(stats.reasoningTokens)} token`])
  if (stats.ttftMs !== undefined) items.push(['İlk token', fmtSeconds(stats.ttftMs)])
  if (stats.tokensPerSec !== undefined) items.push(['Hız', `${fmtInt(Math.round(stats.tokensPerSec))} token/sn`])
  items.push(['Süre', fmtSeconds(stats.ms)])
  if (stats.routedModel) items.push(['Çalışan model', stats.routedModel])
  if (stats.creditsCharged !== undefined && Number(stats.creditsCharged) > 0) items.push(['Kredi', `${stats.creditsCharged} CR`])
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

function finishNotice(m: ChatMessage): string | null {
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

function MessageView({ message, canRegenerate, onRegenerate }: { message: ChatMessage; canRegenerate: boolean; onRegenerate: () => void }) {
  const [copied, setCopied] = useState(false)
  if (message.role === 'user') {
    return (
      <article className="msg msg--user" aria-label="Siz">
        {message.content && <div className="bubble">{message.content}</div>}
        {message.images && message.images.length > 0 && (
          <div className="msg__images">
            {message.images.map((src, i) => (
              <a key={i} href={src} target="_blank" rel="noopener noreferrer" title="Tam boyutta aç">
                <img src={src} alt={`Eklenen görsel ${i + 1}`} />
              </a>
            ))}
          </div>
        )}
        {!message.images?.length && message.imageCount ? (
          <p className="msg__missing">{message.imageCount} görsel bu tarayıcıda bulunamadı.</p>
        ) : null}
      </article>
    )
  }

  const reasoningTokens = message.stats?.reasoningTokens
  const notice = finishNotice(message)
  return (
    <article className="msg msg--assistant" aria-busy={message.pending}>
      <div className="msg__who">
        <Mark size={20} className="msg__avatar" />
        {message.stats?.model ?? 'Model'}
        {message.pending && <small>{message.content || message.reasoning ? 'yazıyor' : 'bekleniyor'}</small>}
      </div>
      {message.reasoning && (
        <details className="thinking" open={message.pending && !message.content}>
          <summary>
            Düşünme
            <span>{reasoningTokens ? `${fmtInt(reasoningTokens)} token` : message.pending ? 'sürüyor' : ''}</span>
          </summary>
          <div className="thinking__body">{message.reasoning}</div>
        </details>
      )}
      <div className="prose">
        {message.content ? <Markdown text={message.content} /> : null}
        {message.pending && !message.reasoning && !message.content && <span className="cursor" aria-hidden="true" />}
      </div>
      {message.error && (
        <div className="notice" role="alert">
          <strong>İstek başarısız.</strong> {message.error}
        </div>
      )}
      {notice && <div className="notice notice--info">{notice}</div>}
      {message.stats && !message.pending && <Stats stats={message.stats} />}
      {!message.pending && (
        <div className="msg__actions">
          {message.content && (
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={async () => {
                await navigator.clipboard.writeText(message.content)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              <Icon name="copy" size={15} /> {copied ? 'Kopyalandı' : 'Kopyala'}
            </button>
          )}
          {canRegenerate && (
            <button type="button" className="btn btn--ghost btn--small" onClick={onRegenerate}>
              <Icon name="refresh" size={15} /> Yeniden üret
            </button>
          )}
        </div>
      )}
    </article>
  )
}

interface Props {
  messages: ChatMessage[]
  busy: boolean
  onRegenerate: () => void
  onStarter: (text: string) => void
}

export function Transcript({ messages, busy, onRegenerate, onStarter }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  useEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const lastIndex = messages.length - 1
  return (
    <div
      className="transcript"
      ref={scroller}
      onScroll={(e) => {
        const el = e.currentTarget
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
      }}
    >
      <div className="transcript__inner">
        {messages.length === 0 ? (
          <div className="empty">
            <Mark size={36} className="empty__mark" />
            <h1>EVREN'e ne sormak istersiniz?</h1>
            <p>Modeli ve ayarları sağdaki panelden seçin. Bağlam ölçeri, geçmişin ve çıktı sınırının pencerede ne kadar yer tuttuğunu gösterir.</p>
            <ul className="starter-list">
              {STARTERS.map((s) => (
                <li key={s}>
                  <button type="button" className="starter" onClick={() => onStarter(s)}>
                    {s.split('\n')[0]}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          messages.map((m, i) => (
            <MessageView
              key={m.id}
              message={m}
              canRegenerate={!busy && i === lastIndex && m.role === 'assistant'}
              onRegenerate={onRegenerate}
            />
          ))
        )}
      </div>
    </div>
  )
}
