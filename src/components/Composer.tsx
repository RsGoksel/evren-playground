import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from './Icon'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024

interface Props {
  draft: string
  onDraft: (text: string) => void
  busy: boolean
  vision: boolean
  maxImages: number
  onSend: (text: string, images: string[]) => void
  onStop: () => void
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function Composer({ draft, onDraft, busy, vision, maxImages, onSend, onStop }: Props) {
  const [images, setImages] = useState<string[]>([])
  const [imageError, setImageError] = useState<string | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const files = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [draft])

  useEffect(() => {
    if (!vision) setImages([])
  }, [vision])

  const canSend = !busy && (draft.trim().length > 0 || images.length > 0)

  function send() {
    if (!canSend) return
    onSend(draft.trim(), images)
    setImages([])
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  async function addFiles(list: FileList | null) {
    if (!list) return
    setImageError(null)
    const picked = Array.from(list).filter((f) => f.type.startsWith('image/'))
    const tooBig = picked.find((f) => f.size > MAX_IMAGE_BYTES)
    if (tooBig) {
      setImageError(`${tooBig.name} 8 MB'tan büyük.`)
      return
    }
    const urls = await Promise.all(picked.map(readAsDataUrl))
    setImages((prev) => [...prev, ...urls].slice(0, maxImages))
    if (images.length + urls.length > maxImages) setImageError(`Bu model istek başına en fazla ${maxImages} görsel alır.`)
  }

  return (
    <div className="composer">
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
        <div className="composer__box">
          {vision && (
            <>
              <button type="button" className="icon-btn" onClick={() => files.current?.click()} aria-label="Görsel ekle" disabled={busy}>
                <Icon name="image" />
              </button>
              <input ref={files} type="file" accept="image/*" multiple hidden onChange={(e) => void addFiles(e.target.files).then(() => (e.target.value = ''))} />
            </>
          )}
          <label htmlFor="composer" className="visually-hidden">
            Mesaj
          </label>
          <textarea
            id="composer"
            ref={input}
            className="composer__input"
            rows={1}
            placeholder="Mesajınızı yazın"
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              if (vision && e.clipboardData.files.length) {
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
              Gönder
            </button>
          )}
        </div>
        <div className="composer__hint">
          <span>
            <kbd>Enter</kbd> gönderir, <kbd>Shift</kbd>+<kbd>Enter</kbd> yeni satır açar
          </span>
          {imageError ? <span className="error-text">{imageError}</span> : vision && <span>Görsel yapıştırabilir ya da ekleyebilirsiniz</span>}
        </div>
      </div>
    </div>
  )
}
