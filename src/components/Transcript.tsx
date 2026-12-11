import { useEffect, useRef, useState } from 'react'
import { compactedCount } from '../lib/compact'
import { fmtBytes } from '../lib/format'
import type { ChatMessage } from '../lib/types'
import { Icon, Mark } from './Icon'
import { LazyMarkdown as Markdown } from './LazyMarkdown'
import { CopyButton, Stats, Thinking, ToolCalls, finishNotice, prettyJson, type ToolResult } from './MessageParts'

const STARTERS = [
  'Bir YOLO modelini Kaggle T4 ile 12 saatlik oturumlara bölerek eğitmek için plan çıkar.',
  'Aşağıdaki Python fonksiyonunu açıklayıp iki birim testi yaz:\n\ndef parcala(toplam, sinir=11):\n    ...',
  'Bağlam penceresi ile çıktı sınırı arasındaki farkı örnekle anlat.',
]

function UserMessage({ message, canEdit, onEdit }: { message: ChatMessage; canEdit: boolean; onEdit: (text: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(message.content)
  if (editing) {
    return (
      <article className="msg msg--user" aria-label="Mesajı düzenle">
        <div className="bubble bubble--editing">
          <textarea
            className="edit-field"
            value={text}
            autoFocus
            rows={Math.min(12, Math.max(2, text.split('\n').length))}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setEditing(false)
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim()) {
                setEditing(false)
                onEdit(text.trim())
              }
            }}
          />
          <div className="edit-actions">
            <button type="button" className="btn btn--small" onClick={() => setEditing(false)}>
              Vazgeç
            </button>
            <button
              type="button"
              className="btn btn--primary btn--small"
              disabled={!text.trim()}
              onClick={() => {
                setEditing(false)
                onEdit(text.trim())
              }}
            >
              Kaydet ve yeniden gönder
            </button>
          </div>
        </div>
        <p className="msg__hint">Bu mesajdan sonraki yanıtlar silinip yeniden üretilir.</p>
      </article>
    )
  }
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
      {!message.images?.length && message.imageCount ? <p className="msg__missing">{message.imageCount} görsel bu tarayıcıda bulunamadı.</p> : null}
      {message.files && message.files.length > 0 && (
        <ul className="msg__files" aria-label="Ekli dosyalar">
          {message.files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <details>
                <summary>
                  <Icon name="file" size={14} /> {f.name} <span className="msg__file-size">{fmtBytes(new Blob([f.text]).size)}</span>
                </summary>
                <pre>{f.text}</pre>
              </details>
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="msg__actions msg__actions--user">
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => {
              setText(message.content)
              setEditing(true)
            }}
          >
            <Icon name="edit" size={14} /> Düzenle
          </button>
        </div>
      )}
    </article>
  )
}

function AssistantMessage({
  message,
  canRegenerate,
  awaitingTools,
  busy,
  onRegenerate,
  onToolResults,
}: {
  message: ChatMessage
  canRegenerate: boolean
  awaitingTools: boolean
  busy: boolean
  onRegenerate: () => void
  onToolResults: (results: ToolResult[]) => void
}) {
  const notice = message.toolCalls?.length ? null : finishNotice(message)
  return (
    <article className="msg msg--assistant" aria-busy={message.pending}>
      <div className="msg__who">
        <Mark size={20} className="msg__avatar" />
        {message.stats?.model ?? 'Model'}
        {message.pending && <small>{message.content || message.reasoning ? 'yazıyor' : 'bekleniyor'}</small>}
      </div>
      <Thinking message={message} />
      <div className="prose">
        {message.content ? <Markdown text={message.content} /> : null}
        {message.pending && !message.reasoning && !message.content && !message.toolCalls?.length && <span className="cursor" aria-hidden="true" />}
      </div>
      {message.toolCalls && message.toolCalls.length > 0 && (
        <ToolCalls calls={message.toolCalls} awaiting={awaitingTools && !message.pending} busy={busy} onSubmit={onToolResults} />
      )}
      {message.error && (
        <div className="notice" role="alert">
          <strong>İstek başarısız.</strong> {message.error}
        </div>
      )}
      {notice && <div className="notice notice--info">{notice}</div>}
      {message.stats && !message.pending && <Stats stats={message.stats} />}
      {!message.pending && (
        <div className="msg__actions">
          {message.content && <CopyButton text={message.content} />}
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

function SummaryMessage({ message, count, canUndo, onUndo }: { message: ChatMessage; count: number; canUndo: boolean; onUndo: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <article className="msg msg--summary" aria-busy={message.pending} aria-label="Konuşma özeti">
      <div className="summary-card">
        <div className="summary-card__head">
          <Icon name="compact" size={16} />
          <strong>{message.pending ? 'Konuşma özetleniyor' : 'Konuşma özeti'}</strong>
          <span className="summary-card__meta">{count} mesaj sıkıştırıldı</span>
        </div>
        {message.pending || open ? (
          <div className="prose summary-card__body">
            {message.content ? <Markdown text={message.content} /> : <span className="cursor" aria-hidden="true" />}
          </div>
        ) : (
          <p className="summary-card__note">Bundan sonra modele önceki mesajlar yerine bu özet gider. Önceki mesajlar yukarıda duruyor.</p>
        )}
        {!message.pending && (
          <div className="msg__actions">
            <button type="button" className="btn btn--ghost btn--small" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              <Icon name="eye" size={15} /> {open ? 'Özeti gizle' : 'Özeti göster'}
            </button>
            {message.content && <CopyButton text={message.content} />}
            {canUndo && (
              <button type="button" className="btn btn--ghost btn--small" onClick={onUndo} title="Özeti siler; sıkıştırılan mesajlar yeniden modele gider">
                <Icon name="refresh" size={15} /> Geri al
              </button>
            )}
          </div>
        )}
        {message.stats && !message.pending && <Stats stats={message.stats} />}
      </div>
    </article>
  )
}

function ToolMessage({ message }: { message: ChatMessage }) {
  return (
    <article className="msg msg--tool" aria-label="Araç sonucu">
      <div className="toolresult">
        <span className="toolresult__label">
          <Icon name="code" size={14} /> {message.toolName ?? 'araç'} sonucu
        </span>
        <pre>{prettyJson(message.content)}</pre>
      </div>
    </article>
  )
}

interface Props {
  messages: ChatMessage[]
  busy: boolean
  onRegenerate: () => void
  onStarter: (text: string) => void
  onEdit: (messageId: string, text: string) => void
  onToolResults: (results: ToolResult[]) => void
  onUndoCompact: (summaryId: string) => void
}

export function Transcript({ messages, busy, onRegenerate, onStarter, onEdit, onToolResults, onUndoCompact }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  useEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const lastIndex = messages.length - 1
  const last = messages[lastIndex]
  // Son mesaj araç çağrısı bekleyen bir asistan yanıtıysa sonuç girişi açılır.
  const awaitingId = last?.role === 'assistant' && last.toolCalls?.length && !last.pending && !last.error ? last.id : null
  // Sıkıştırılan mesajlar bir arada, kapalı bir bölümde durur; salt okunurdur.
  const compacted = messages.filter((m) => m.compacted)

  function render(m: ChatMessage, i: number, readOnly: boolean) {
    if (m.summary) return <SummaryMessage key={m.id} message={m} count={compactedCount(messages, m.id)} canUndo={!readOnly && !busy} onUndo={() => onUndoCompact(m.id)} />
    if (m.role === 'user') return <UserMessage key={m.id} message={m} canEdit={!readOnly && !busy} onEdit={(text) => onEdit(m.id, text)} />
    if (m.role === 'tool') return <ToolMessage key={m.id} message={m} />
    return (
      <AssistantMessage
        key={m.id}
        message={m}
        busy={busy}
        canRegenerate={!readOnly && !busy && i === lastIndex}
        awaitingTools={!readOnly && m.id === awaitingId}
        onRegenerate={onRegenerate}
        onToolResults={onToolResults}
      />
    )
  }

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
          <>
            {compacted.length > 0 && (
              <details className="compacted">
                <summary>Sıkıştırılan {compacted.length} mesaj (modele gitmiyor)</summary>
                <div className="compacted__list">{compacted.map((m) => render(m, -1, true))}</div>
              </details>
            )}
            {messages.map((m, i) => (m.compacted ? null : render(m, i, false)))}
          </>
        )}
      </div>
    </div>
  )
}
