import { useEffect, useRef, useState, type DragEvent } from 'react'
import { fmtDuration, recorderFormat, rmsLevel } from '../lib/audio'
import { transcribe } from '../lib/evren'
import { downloadText } from '../lib/exporter'
import { fmtBytes, fmtSeconds } from '../lib/format'
import { AUDIO_ACCEPT, MAX_UPLOAD_BYTES, baseName, type StudioSettings } from '../lib/studio'
import { AudioPlayer, LevelBars } from './AudioPlayer'
import { Icon } from './Icon'
import { CopyButton } from './MessageParts'

interface Clip {
  blob: Blob
  url: string
  name: string
}

interface Result {
  text: string
  format: 'json' | 'srt'
  ms: number
  model: string
}

interface Recording {
  recorder: MediaRecorder
  stream: MediaStream
  ctx: AudioContext
  frame: number
  cancelled: boolean
}

function micError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Mikrofon izni verilmedi. Adres çubuğundaki izin simgesinden mikrofona izin verip yeniden deneyin.'
  if (name === 'NotFoundError') return 'Bu bilgisayarda kullanılabilir mikrofon bulunamadı.'
  if (name === 'NotReadableError') return 'Mikrofon başka bir uygulama tarafından kullanılıyor.'
  return `Kayıt başlatılamadı: ${err instanceof Error ? err.message : String(err)}`
}

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

interface Props {
  apiKey: string
  settings: StudioSettings['asr']
  describeError: (err: unknown) => string
}

export function TranscribeTool({ apiKey, settings, describeError }: Props) {
  const [clip, setClip] = useState<Clip | null>(null)
  const [recording, setRecording] = useState(false)
  const [levels, setLevels] = useState<number[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const rec = useRef<Recording | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip.url)
    },
    [clip],
  )
  useEffect(
    () => () => {
      abortRef.current?.abort()
      const r = rec.current
      if (r) {
        r.cancelled = true
        r.recorder.stop()
      }
    },
    [],
  )

  function loadClip(blob: Blob, name: string) {
    if (blob.size > MAX_UPLOAD_BYTES) return setError(`Dosya ${fmtBytes(blob.size)}; en fazla ${fmtBytes(MAX_UPLOAD_BYTES)} yüklenebilir.`)
    abortRef.current?.abort()
    setClip({ blob, url: URL.createObjectURL(blob), name })
    setResult(null)
    setError(null)
  }

  function pickFile(f: File) {
    if (f.type && !f.type.startsWith('audio/') && !f.type.startsWith('video/')) return setError('Yalnız ses dosyası seçin (MP3, WAV, M4A, WebM, OGG, FLAC).')
    loadClip(f, f.name)
  }

  async function startRecording() {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Bu tarayıcı mikrofon kaydını desteklemiyor. Bir ses dosyası seçin.')
      return
    }
    let stream: MediaStream | null = null
    let ctx: AudioContext | null = null
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const { mimeType, ext } = recorderFormat((t) => MediaRecorder.isTypeSupported(t))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      const buf = new Float32Array(analyser.fftSize)
      const chunks: Blob[] = []
      const live = { stream, ctx }
      const state: Recording = { recorder, stream, ctx, frame: 0, cancelled: false }
      const started = performance.now()
      let last = 0
      const tick = (t: number) => {
        if (t - last > 70) {
          last = t
          analyser.getFloatTimeDomainData(buf)
          // Konuşma RMS'i çoğunlukla 0,02–0,25 arasında; göstergede okunur olsun diye büyütülür.
          setLevels((ls) => [...ls.slice(-63), Math.min(1, rmsLevel(buf) * 5)])
          setElapsed((t - started) / 1000)
        }
        state.frame = requestAnimationFrame(tick)
      }
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onstop = () => {
        cancelAnimationFrame(state.frame)
        live.stream.getTracks().forEach((track) => track.stop())
        void live.ctx.close()
        if (rec.current === state) rec.current = null
        setRecording(false)
        if (state.cancelled || !chunks.length) return
        loadClip(new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }), `kayit-${stamp()}.${ext}`)
      }
      rec.current = state
      setLevels([])
      setElapsed(0)
      setRecording(true)
      recorder.start(250)
      state.frame = requestAnimationFrame(tick)
    } catch (err) {
      // getUserMedia başarılı olup sonraki adım düşerse mikrofon açık kalmasın.
      stream?.getTracks().forEach((track) => track.stop())
      void ctx?.close()
      setError(micError(err))
    }
  }

  function stopRecording(cancel: boolean) {
    const r = rec.current
    if (!r) return
    r.cancelled = cancel
    r.recorder.stop()
  }

  async function run() {
    if (!clip || busy) return
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setError(null)
    const t0 = performance.now()
    try {
      const text = await transcribe(
        apiKey,
        clip.blob,
        { model: settings.model, filename: clip.name, language: settings.language || undefined, prompt: settings.prompt.trim() || undefined, responseFormat: settings.format },
        controller.signal,
      )
      setResult({ text, format: settings.format, ms: performance.now() - t0, model: settings.model })
    } catch (err) {
      if (!controller.signal.aborted) setError(describeError(err))
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setBusy(false)
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) pickFile(f)
  }

  return (
    <div className="studio__grid">
      <section className="pane" aria-labelledby="asr-in">
        <h2 id="asr-in" className="pane__title">
          Ses
        </h2>
        <input
          ref={picker}
          type="file"
          accept={AUDIO_ACCEPT}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) pickFile(f)
            e.target.value = ''
          }}
        />
        {recording ? (
          <div className="rec" role="group" aria-label="Kayıt">
            <div className="rec__status">
              <span className="rec__dot" aria-hidden="true" />
              Kaydediliyor <span className="num">{fmtDuration(elapsed)}</span>
            </div>
            <LevelBars levels={levels} slots={64} />
            <div className="pane__actions">
              <button type="button" className="btn btn--dark" onClick={() => stopRecording(false)}>
                <Icon name="stop" size={14} /> Kaydı bitir
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => stopRecording(true)}>
                Vazgeç
              </button>
            </div>
          </div>
        ) : !clip ? (
          <>
            <button
              type="button"
              className="drop"
              data-drag={dragging}
              onClick={() => picker.current?.click()}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes('Files')) return
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <Icon name="wave" size={22} />
              <strong>Ses dosyası seçin</strong>
              <span>Dosyayı buraya sürükleyin. MP3, WAV, M4A, WebM, OGG ve FLAC; en fazla {fmtBytes(MAX_UPLOAD_BYTES)}.</span>
            </button>
            <div className="pane__actions">
              <button type="button" className="btn" onClick={() => void startRecording()}>
                <Icon name="mic" size={16} /> Mikrofonla kaydet
              </button>
            </div>
          </>
        ) : (
          <div className="filecard">
            <div className="filecard__bar">
              <Icon name="wave" size={16} />
              <span className="filecard__name" title={clip.name}>
                {clip.name}
              </span>
              <span className="filecard__size num">{fmtBytes(clip.blob.size)}</span>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => picker.current?.click()}>
                Değiştir
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Sesi kaldır"
                onClick={() => {
                  abortRef.current?.abort()
                  setClip(null)
                  setResult(null)
                }}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <AudioPlayer src={clip.url} blob={clip.blob} label={clip.name} />
          </div>
        )}
        {!recording && (
          <div className="pane__actions">
            <button type="button" className="btn btn--primary" onClick={() => void run()} disabled={!clip || busy}>
              {busy ? 'Yazıya dökülüyor' : 'Yazıya dök'}
            </button>
            {clip && !busy && (
              <button type="button" className="btn btn--ghost" onClick={() => void startRecording()}>
                <Icon name="mic" size={16} /> Yeni kayıt
              </button>
            )}
            {busy && (
              <button type="button" className="btn btn--ghost" onClick={() => abortRef.current?.abort()}>
                Vazgeç
              </button>
            )}
          </div>
        )}
        {error && (
          <div className="notice" role="alert">
            <strong>İşlem tamamlanamadı.</strong> {error}
          </div>
        )}
      </section>

      <section className="pane pane--output" aria-labelledby="asr-out" aria-busy={busy}>
        <div className="pane__head">
          <h2 id="asr-out" className="pane__title">
            Metin
          </h2>
        </div>
        {!result ? (
          <p className="pane__empty">{busy ? 'EVREN sesi dinliyor.' : 'Konuşmanın metni burada görünür. SRT seçerseniz zaman damgalı altyazı alırsınız.'}</p>
        ) : (
          <>
            <p className="pane__meta">
              {result.model}, {fmtSeconds(result.ms)}
            </p>
            {result.text.trim() ? (
              <pre className={result.format === 'srt' ? 'transcript-text transcript-text--srt' : 'transcript-text'}>{result.text.trim()}</pre>
            ) : (
              <p className="pane__empty">Seste konuşma bulunamadı.</p>
            )}
            {result.text.trim() && (
              <div className="pane__actions">
                <CopyButton text={result.text.trim()} label="Metni kopyala" />
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={() =>
                    downloadText(
                      `${baseName(clip?.name ?? 'kayit')}.${result.format === 'srt' ? 'srt' : 'txt'}`,
                      result.text.trim() + '\n',
                      result.format === 'srt' ? 'application/x-subrip' : 'text/plain',
                    )
                  }
                >
                  <Icon name="download" size={15} /> {result.format === 'srt' ? 'SRT olarak indir' : 'Metin olarak indir'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
