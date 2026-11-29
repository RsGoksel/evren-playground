import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { prepareImage } from '../lib/images'
import { Icon } from './Icon'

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
  /** Göndermeden önceki maliyet tahmini (ör. "1 Aralık tarihine kadar ücretsiz" ya da "≈ en çok 0,02 CR"). */
  costHint?: string
  /** Aynı sayfada iki yazma alanı olduğunda (sohbet ve karşılaştırma) kimlikler çakışmasın. */
  inputId?: string
  placeholder?: string
  sendLabel?: string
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
  placeholder = 'Mesajınızı yazın',
  sendLabel = 'Gönder',
}: Props) {
  const [images, setImages] = useState<string[]>([])
  const [imageError, setImageError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const files = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    // Gizli görünümde (display: none) ölçü 0 gelir; o zaman doğal yükseklikte bırakılır.
    if (el.scrollHeight) el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [draft])

  const blockedByModel = images.length > 0 && !vision
  const tooMany = vision && images.length > maxImages
  const canSend = !busy && !blockedByModel && !tooMany && (draft.trim().length > 0 || images.length > 0)
  const suggestion = visionModels[0]

  function send() {
    if (!canSend) return
    onSend(draft.trim(), images)
    setImages([])
    setImageError(null)
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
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
        <div className="composer__box">
          <button type="button" className="icon-btn" onClick={() => files.current?.click()} aria-label="Görsel ekle" title="Görsel ekle" disabled={busy}>
            <Icon name="image" />
          </button>
          <input
            ref={files}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            hidden
            onChange={(e) => void addFiles(e.target.files).then(() => (e.target.value = ''))}
          />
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
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault()
                void addFiles(e.clipboardData.files)
              }
            }}
          />
          {busy ? (
            <button type="button" className="btn btn--dark btn--pill" onClick={onStop}>
              <Icon name="stop" size={14} /> Durdur
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--pill" onClick={send} disabled={!canSend}>
              {sendLabel}
            </button>
          )}
        </div>
        <div className="composer__hint">
          <span>
            <kbd>Enter</kbd> gönderir, <kbd>Shift</kbd>+<kbd>Enter</kbd> yeni satır açar
          </span>
          {imageError ? (
            <span className="error-text">{imageError}</span>
          ) : costHint ? (
            <span className="composer__cost" title="Bu isteğin tahmini maliyeti; gerçek tahsilat yanıtın altında yazar">
              {costHint}
            </span>
          ) : (
            <span>Görseli ekleyin, yapıştırın ya da sürükleyin</span>
          )}
        </div>
      </div>
    </div>
  )
}
