import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { prepareImage } from '../lib/images'
import { Icon, SendMark } from './Icon'

/** "/" ile çalışan komut (Claude Code'daki gibi). arg: komut adından sonraki metin. */
export interface SlashCommand {
  name: string
  hint: string
  run: (arg: string) => void
}

interface Props {
  draft: string
  onDraft: (text: string) => void
  busy: boolean
  modelId: string
  vision: boolean
  maxImages: number
  /** Görsel destekleyen sohbet modelleri; seçili model görsel almıyorsa geçiş önerilir. */
  visionModels: string[]
  onSwitchModel: (id: string) => void
  onSend: (text: string, images: string[]) => void
  onStop: () => void
  /** Göndermeden önceki maliyet tahmini (ör. "≈ en çok 0,02 CR"). */
  costHint?: string
  /** Aynı sayfada iki yazma alanı olduğunda (sohbet ve karşılaştırma) kimlikler çakışmasın. */
  inputId?: string
  placeholder?: string
  sendLabel?: string
  /** Araç satırındaki model seçici; verilmezse gösterilmez (karşılaştırmada model sütunlardadır). */
  models?: string[]
  /** Düşünme anahtarı; model düşünmüyorsa undefined. */
  thinking?: { on: boolean; onToggle: () => void }
  /** Bağlam penceresinin doluluğu (0–1) ve açıklaması. */
  context?: { ratio: number; label: string }
  commands?: SlashCommand[]
  /** Boş kutuda ↑ ile geri çağrılacak önceki mesajlar (eskiden yeniye). */
  history?: string[]
}

function ContextRing({ ratio, label }: { ratio: number; label: string }) {
  const r = 7
  const c = 2 * Math.PI * r
  const clamped = Math.min(1, Math.max(0, ratio))
  return (
    <span className="ctx-ring" data-level={ratio > 0.85 ? 'high' : 'ok'} title={label} aria-label={label} role="img">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r={r} className="ctx-ring__track" />
        <circle cx="10" cy="10" r={r} className="ctx-ring__fill" strokeDasharray={`${c * Math.max(clamped, 0.02)} ${c}`} transform="rotate(-90 10 10)" />
      </svg>
    </span>
  )
}

export function Composer({
  draft,
  onDraft,
  busy,
  modelId,
  vision,
  maxImages,
  visionModels,
  onSwitchModel,
  onSend,
  onStop,
  costHint,
  inputId = 'composer',
  placeholder = "EVREN'e yazın; komutlar için /",
  sendLabel = 'Gönder',
  models,
  thinking,
  context,
  commands,
  history,
}: Props) {
  const [images, setImages] = useState<string[]>([])
  const [imageError, setImageError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [recall, setRecall] = useState<number | null>(null)
  const [selected, setSelected] = useState(0)
  const input = useRef<HTMLTextAreaElement>(null)
  const files = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    // Gizli görünümde (display: none) ölçü 0 gelir; o zaman doğal yükseklikte bırakılır.
    if (el.scrollHeight) el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [draft])

  // "/kom" yazılırken eşleşen komutlar (ilk boşluğa kadar).
  const slashWord = commands?.length && /^\/\S*$/.test(draft) ? draft.slice(1).toLocaleLowerCase('tr') : null
  const matches = slashWord === null ? [] : (commands ?? []).filter((c) => c.name.startsWith(slashWord))
  useEffect(() => setSelected(0), [slashWord])

  const blockedByModel = images.length > 0 && !vision
  const tooMany = vision && images.length > maxImages
  const canSend = !busy && !blockedByModel && !tooMany && (draft.trim().length > 0 || images.length > 0)
  const suggestion = visionModels[0]

  function runCommand(text: string): boolean {
    const m = /^\/(\S+)\s*(.*)$/s.exec(text.trim())
    const cmd = m && commands?.find((c) => c.name === m[1].toLocaleLowerCase('tr'))
    if (!m || !cmd) return false
    cmd.run(m[2].trim())
    onDraft('')
    return true
  }

  function send() {
    if (draft.trim().startsWith('/') && runCommand(draft)) return
    if (!canSend) return
    onSend(draft.trim(), images)
    setImages([])
    setImageError(null)
    setRecall(null)
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return
    if (matches.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      setSelected((i) => (i + (e.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length)
      return
    }
    if (matches.length && (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey && slashWord !== matches[selected].name))) {
      e.preventDefault()
      onDraft(`/${matches[selected].name} `)
      return
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
      return
    }
    if (e.key === 'Escape' && busy) {
      e.preventDefault()
      onStop()
      return
    }
    // Claude Code gibi: kutu boşken ya da geri çağrılmış mesajdayken ↑/↓ önceki mesajlarda gezer.
    if (history?.length && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && (draft === '' || recall !== null)) {
      const up = e.key === 'ArrowUp'
      const next = recall === null ? (up ? history.length - 1 : null) : up ? Math.max(0, recall - 1) : recall + 1 < history.length ? recall + 1 : null
      if (recall === null && !up) return
      e.preventDefault()
      setRecall(next)
      onDraft(next === null ? '' : history[next])
    }
  }

  async function addFiles(list: FileList | File[] | null) {
    if (!list) return
    setImageError(null)
    const picked = Array.from(list).filter((f) => f.type.startsWith('image/'))
    if (!picked.length) {
      setImageError('Yalnız görsel dosyaları eklenebilir.')
      return
    }
    const results = await Promise.allSettled(picked.map((f) => prepareImage(f)))
    const urls = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failed) setImageError(failed.reason instanceof Error ? failed.reason.message : 'Görsel okunamadı.')
    setImages((prev) => [...prev, ...urls].slice(0, 16))
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void addFiles(e.dataTransfer.files)
  }

  return (
    <div
      className="composer"
      data-drag={dragging}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={onDrop}
    >
      <div className="composer__inner">
        {images.length > 0 && (
          <div className="composer__thumbs">
            {images.map((src, i) => (
              <div className="thumb" key={i}>
                <img src={src} alt={`Eklenecek görsel ${i + 1}`} />
                <button type="button" aria-label={`Görsel ${i + 1}'i kaldır`} onClick={() => setImages((p) => p.filter((_, j) => j !== i))}>
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {blockedByModel && (
          <div className="composer__warn" role="status">
            <span>{modelId} görsel almıyor.</span>
            {suggestion && (
              <button type="button" className="btn btn--small" onClick={() => onSwitchModel(suggestion)}>
                {suggestion} modeline geç
              </button>
            )}
          </div>
        )}
        {tooMany && (
          <div className="composer__warn" role="status">
            <span>
              {modelId} istek başına en fazla {maxImages} görsel alır; {images.length - maxImages} görseli kaldırın.
            </span>
          </div>
        )}
        {imageError && (
          <div className="composer__warn" role="alert">
            <span>{imageError}</span>
          </div>
        )}
        {matches.length > 0 && (
          <ul className="slash-menu" role="listbox" aria-label="Komutlar">
            {matches.map((c, i) => (
              <li key={c.name} role="option" aria-selected={i === selected}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onDraft(`/${c.name} `)}>
                  <span className="slash-menu__name">/{c.name}</span>
                  <span className="slash-menu__hint">{c.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="composer__box">
          <label htmlFor={inputId} className="visually-hidden">
            Mesaj
          </label>
          <textarea
            id={inputId}
            ref={input}
            className="composer__input"
            rows={1}
            placeholder={dragging ? 'Görseli buraya bırakın' : placeholder}
            value={draft}
            onChange={(e) => {
              onDraft(e.target.value)
              setRecall(null)
            }}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault()
                void addFiles(e.clipboardData.files)
              }
            }}
          />
          <div className="composer__bar">
            <button type="button" className="icon-btn" onClick={() => files.current?.click()} aria-label="Görsel ekle" title="Görsel ekle (yapıştırabilir ya da sürükleyebilirsiniz)" disabled={busy}>
              <Icon name="plus" />
            </button>
            <input
              ref={files}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              hidden
              onChange={(e) => void addFiles(e.target.files).then(() => (e.target.value = ''))}
            />
            {models && models.length > 0 && (
              <label className="bar-chip bar-chip--select" title="Model">
                <span className="visually-hidden">Model</span>
                <select value={modelId} onChange={(e) => onSwitchModel(e.target.value)} disabled={busy}>
                  {!models.includes(modelId) && <option value={modelId}>{modelId}</option>}
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {thinking && (
              <button type="button" className="bar-chip" aria-pressed={thinking.on} onClick={thinking.onToggle} title="Düşünmeyi aç ya da kapat">
                <Icon name="bolt" size={14} /> {thinking.on ? 'Düşünme açık' : 'Düşünme kapalı'}
              </button>
            )}
            {context && <ContextRing ratio={context.ratio} label={context.label} />}
            <span className="composer__spacer" />
            {costHint && (
              <span className="composer__cost" title="Bu isteğin tahmini maliyeti; gerçek tahsilat yanıtın altında yazar">
                {costHint}
              </span>
            )}
            {busy ? (
              <button type="button" className="send-btn send-btn--stop" onClick={onStop} aria-label="Durdur (Esc)" title="Durdur (Esc)">
                <Icon name="stop" size={14} />
              </button>
            ) : (
              <button type="button" className="send-btn" onClick={send} disabled={!canSend && !draft.trim().startsWith('/')} aria-label={sendLabel} title={`${sendLabel} (Enter); yeni satır Shift+Enter`}>
                <SendMark size={20} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
