import { useEffect, useRef, useState } from 'react'
import { speech } from '../lib/evren'
import { fmtInt, fmtSeconds } from '../lib/format'
import type { StudioSettings } from '../lib/studio'
import { AudioPlayer } from './AudioPlayer'
import { Icon } from './Icon'

export const VOICE_LABELS: Record<string, string> = { default: 'Varsayılan', ece: 'Ece', deniz: 'Deniz', emre: 'Emre', kaan: 'Kaan' }
const MAX_TAKES = 12

interface Take {
  id: string
  url: string
  blob: Blob
  text: string
  voice: string
  speed: number
  format: string
  ms: number
}

interface Props {
  apiKey: string
  settings: StudioSettings['tts']
  describeError: (err: unknown) => string
}

const SAMPLE = 'Merhaba! Bu ses EVREN üzerinde, voxcpm2 modeliyle üretildi. Hız ve ses tarifini sağdaki panelden değiştirebilirsiniz.'

export function SpeechTool({ apiKey, settings, describeError }: Props) {
  const [text, setText] = useState('')
  const [takes, setTakes] = useState<Take[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const urls = useRef(new Set<string>())
  const abortRef = useRef<AbortController | null>(null)

  // Listeden çıkan okumaların ses adresleri serbest bırakılır.
  useEffect(() => {
    const live = new Set(takes.map((t) => t.url))
    for (const u of urls.current) {
      if (live.has(u)) continue
      URL.revokeObjectURL(u)
      urls.current.delete(u)
    }
  }, [takes])
  useEffect(
    () => () => {
      abortRef.current?.abort()
      for (const u of urls.current) URL.revokeObjectURL(u)
    },
    [],
  )

  async function speak() {
    const input = text.trim()
    if (!input || busy) return
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setError(null)
    const t0 = performance.now()
    try {
      const blob = await speech(
        apiKey,
        {
          model: settings.model,
          input,
          voice: settings.voice,
          response_format: settings.format,
          speed: settings.speed ?? undefined,
          instructions: settings.instructions.trim() || undefined,
          seed: settings.seed ?? undefined,
        },
        controller.signal,
      )
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      const take: Take = { id: crypto.randomUUID(), url, blob, text: input, voice: settings.voice, speed: settings.speed ?? 1, format: settings.format, ms: performance.now() - t0 }
      setTakes((ts) => [take, ...ts.slice(0, MAX_TAKES - 1)])
    } catch (err) {
      if (!controller.signal.aborted) setError(describeError(err))
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setBusy(false)
    }
  }

  return (
    <div className="studio__grid">
      <section className="pane" aria-labelledby="tts-in">
        <h2 id="tts-in" className="pane__title">
          <label htmlFor="tts-text">Seslendirilecek metin</label>
        </h2>
        <textarea
          id="tts-text"
          className="field studio__text"
          rows={9}
          placeholder={SAMPLE}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              void speak()
            }
          }}
        />
        <div className="pane__hint">
          <span className="num">{fmtInt(text.length)} karakter</span>
          {!text && (
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setText(SAMPLE)}>
              Örnek metni kullan
            </button>
          )}
          <span>Uzun metin cümle sonlarından bölünerek okunur.</span>
        </div>
        <div className="pane__actions">
          <button type="button" className="btn btn--primary" onClick={() => void speak()} disabled={busy || !text.trim()}>
            {busy ? 'Seslendiriliyor' : 'Seslendir'}
          </button>
          {busy && (
            <button type="button" className="btn btn--ghost" onClick={() => abortRef.current?.abort()}>
              Vazgeç
            </button>
          )}
          <span className="pane__kbd">
            <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>Enter</kbd>
          </span>
        </div>
        {error && (
          <div className="notice" role="alert">
            <strong>Ses üretilemedi.</strong> {error}
          </div>
        )}
      </section>

      <section className="pane pane--output" aria-labelledby="tts-out" aria-busy={busy}>
        <div className="pane__head">
          <h2 id="tts-out" className="pane__title">
            Okumalar
          </h2>
          {takes.length > 1 && (
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => setTakes([])}
            >
              Hepsini sil
            </button>
          )}
        </div>
        {!takes.length ? (
          <p className="pane__empty">
            {busy ? 'EVREN metni seslendiriyor.' : 'Ürettiğiniz okumalar burada sıralanır; sesi ya da hızı değiştirip yeniden üreterek karşılaştırabilirsiniz.'}
          </p>
        ) : (
          <ol className="takes">
            {takes.map((t) => {
              const voice = VOICE_LABELS[t.voice] ?? t.voice
              return (
                <li key={t.id} className="take">
                  <div className="take__head">
                    <strong>{voice}</strong>
                    <span className="take__meta">
                      hız {t.speed.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}, {t.format}, {fmtSeconds(t.ms)} içinde üretildi
                    </span>
                  </div>
                  <AudioPlayer src={t.url} blob={t.blob} label={`${voice} okuması`} />
                  <p className="take__text" title={t.text}>
                    {t.text}
                  </p>
                  <div className="take__actions">
                    <a className="btn btn--ghost btn--small" href={t.url} download={`seslendirme-${t.voice}.${t.format}`}>
                      <Icon name="download" size={15} /> İndir
                    </a>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={() => setTakes((ts) => ts.filter((x) => x.id !== t.id))}
                    >
                      <Icon name="trash" size={15} /> Sil
                    </button>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
