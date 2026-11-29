import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useStableHandler } from '../hooks/useStableHandler'
import { ocrFile, type OcrResult } from '../lib/evren'
import { downloadText } from '../lib/exporter'
import { fmtBytes, fmtInt, fmtSeconds } from '../lib/format'
import { MAX_UPLOAD_BYTES, OCR_ACCEPT, baseName, blockText, boxPercent, categoryLabel, htmlTablesToMarkdown, isPdf, type StudioSettings } from '../lib/studio'
import { Icon } from './Icon'
import { LazyMarkdown as Markdown } from './LazyMarkdown'
import { CopyButton } from './MessageParts'

interface Result {
  data: OcrResult
  ms: number
  model: string
}

interface Block {
  key: string
  page: number
  category: string | null | undefined
  text: string
  box: ReturnType<typeof boxPercent>
}

function blocksOf(data: OcrResult): Block[] {
  return (data.pages ?? []).flatMap((p) =>
    (p.blocks ?? []).map((b, i) => ({ key: `${p.page}:${i}`, page: p.page, category: b.category, text: b.text, box: boxPercent(b.bbox, p.width, p.height) })),
  )
}

interface Props {
  apiKey: string
  settings: StudioSettings['ocr']
  /** Görünür sekme bu mu (panodan yapıştırma yalnız o zaman dinlenir). */
  active: boolean
  describeError: (err: unknown) => string
}

export function OcrTool({ apiKey, settings, active, describeError }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'text' | 'blocks'>('text')
  const [hover, setHover] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )
  useEffect(() => () => abortRef.current?.abort(), [])

  function pick(f: File) {
    if (!f.type.startsWith('image/') && !isPdf(f)) return setError('Yalnız görsel ya da PDF dosyası seçin.')
    if (f.size > MAX_UPLOAD_BYTES) return setError(`Dosya ${fmtBytes(f.size)}; en fazla ${fmtBytes(MAX_UPLOAD_BYTES)} yüklenebilir.`)
    abortRef.current?.abort()
    setFile(f)
    setPreview(isPdf(f) ? null : URL.createObjectURL(f))
    setResult(null)
    setError(null)
    setHover(null)
  }

  // Sekme açıkken panodan görsel yapıştırılabilir (yazı alanlarındaki yapıştırma hariç).
  const onPastedFile = useStableHandler(pick)
  useEffect(() => {
    if (!active) return
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('textarea, input, [contenteditable="true"]')) return
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/') || isPdf(x))
      if (!f) return
      e.preventDefault()
      onPastedFile(f)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [active, onPastedFile])

  async function extract() {
    if (!file || busy) return
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setError(null)
    const t0 = performance.now()
    try {
      const data = await ocrFile(apiKey, file, { model: settings.model, filename: file.name || 'gorsel.png', layout: settings.layout }, controller.signal)
      setResult({ data, ms: performance.now() - t0, model: settings.model })
      setMode('text')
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
    if (f) pick(f)
  }

  const blocks = result ? blocksOf(result.data) : []
  // Tablolar HTML gelir; gösterim, kopyalama ve indirme Markdown tablosuyla yapılır.
  const text = result ? htmlTablesToMarkdown(result.data.text) : ''
  const pages = result?.data.pages ?? []
  const pdf = file ? isPdf(file) : false
  const meta = result
    ? [result.model, fmtSeconds(result.ms), pages.length > 1 ? `${pages.length} sayfa` : '', blocks.length ? `${fmtInt(blocks.length)} blok` : ''].filter(Boolean).join(', ')
    : ''

  return (
    <div className="studio__grid">
      <section className="pane" aria-labelledby="ocr-in">
        <h2 id="ocr-in" className="pane__title">
          Belge
        </h2>
        <input
          ref={picker}
          type="file"
          accept={OCR_ACCEPT}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) pick(f)
            e.target.value = ''
          }}
        />
        {!file ? (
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
            <Icon name="scan" size={22} />
            <strong>Görsel ya da PDF seçin</strong>
            <span>Dosyayı buraya sürükleyin ya da panodan yapıştırın. PNG, JPEG, WebP ve PDF; en fazla {fmtBytes(MAX_UPLOAD_BYTES)}.</span>
          </button>
        ) : (
          <div
            className="filecard"
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('Files')) e.preventDefault()
            }}
            onDrop={onDrop}
          >
            <div className="filecard__bar">
              <Icon name={pdf ? 'file' : 'image'} size={16} />
              <span className="filecard__name" title={file.name}>
                {file.name || 'Yapıştırılan görsel'}
              </span>
              <span className="filecard__size num">{fmtBytes(file.size)}</span>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => picker.current?.click()}>
                Değiştir
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Dosyayı kaldır"
                onClick={() => {
                  abortRef.current?.abort()
                  setFile(null)
                  setPreview(null)
                  setResult(null)
                  setError(null)
                }}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            {preview ? (
              <div className="ocr-stage">
                <img src={preview} alt={`Seçilen görsel: ${file.name || 'yapıştırılan görsel'}`} />
                {blocks.map(
                  (b) =>
                    b.box && (
                      <span
                        key={b.key}
                        className="ocr-box"
                        data-active={hover === b.key}
                        title={categoryLabel(b.category)}
                        style={{ left: `${b.box.left}%`, top: `${b.box.top}%`, width: `${b.box.width}%`, height: `${b.box.height}%` }}
                        onMouseEnter={() => setHover(b.key)}
                        onMouseLeave={() => setHover(null)}
                      />
                    ),
                )}
              </div>
            ) : (
              <p className="filecard__note">{pages.length ? `PDF, ${pages.length} sayfa.` : 'PDF sayfaları sırayla okunur.'} Sayfa önizlemesi gösterilmez; metin ve bloklar sayfa sayfa listelenir.</p>
            )}
          </div>
        )}
        <div className="pane__actions">
          <button type="button" className="btn btn--primary" onClick={() => void extract()} disabled={!file || busy}>
            {busy ? 'Metin çıkarılıyor' : 'Metni çıkar'}
          </button>
          {busy && (
            <button type="button" className="btn btn--ghost" onClick={() => abortRef.current?.abort()}>
              Vazgeç
            </button>
          )}
        </div>
        {error && (
          <div className="notice" role="alert">
            <strong>Metin çıkarılamadı.</strong> {error}
          </div>
        )}
      </section>

      <section className="pane pane--output" aria-labelledby="ocr-out" aria-busy={busy}>
        <div className="pane__head">
          <h2 id="ocr-out" className="pane__title">
            Metin
          </h2>
          {result && blocks.length > 0 && (
            <div className="segmented segmented--inline" role="group" aria-label="Görünüm">
              <button type="button" aria-pressed={mode === 'text'} onClick={() => setMode('text')}>
                Metin
              </button>
              <button type="button" aria-pressed={mode === 'blocks'} onClick={() => setMode('blocks')}>
                Bloklar
              </button>
            </div>
          )}
        </div>
        {!result ? (
          <p className="pane__empty">{busy ? 'EVREN belgeyi okuyor.' : 'Çıkarılan metin burada görünür. Düzen blokları açıksa her blok görselin üzerinde işaretlenir.'}</p>
        ) : (
          <>
            <p className="pane__meta">{meta}</p>
            {mode === 'blocks' ? (
              <ol className="blocks">
                {blocks.map((b) => (
                  <li
                    key={b.key}
                    data-active={hover === b.key}
                    tabIndex={b.box && preview ? 0 : undefined}
                    onMouseEnter={() => setHover(b.key)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(b.key)}
                    onBlur={() => setHover(null)}
                  >
                    <span className="blocks__cat">
                      {categoryLabel(b.category)}
                      {pages.length > 1 ? `, sayfa ${b.page}` : ''}
                    </span>
                    {/<table/i.test(b.text) ? (
                      <div className="blocks__text prose">
                        <Markdown text={blockText(b.text)} />
                      </div>
                    ) : (
                      <span className="blocks__text">{blockText(b.text)}</span>
                    )}
                  </li>
                ))}
              </ol>
            ) : pages.length > 1 ? (
              pages.map((p) => (
                <article key={p.page} className="ocr-page" aria-label={`Sayfa ${p.page}`}>
                  <h3>Sayfa {p.page}</h3>
                  <div className="prose">
                    <Markdown text={htmlTablesToMarkdown(p.text)} />
                  </div>
                </article>
              ))
            ) : (
              <div className="prose">{text.trim() ? <Markdown text={text} /> : <p className="pane__empty">Belgede metin bulunamadı.</p>}</div>
            )}
            {text.trim() && (
              <div className="pane__actions">
                <CopyButton text={text} label="Metni kopyala" />
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={() => downloadText(`${baseName(file?.name ?? 'ocr')}.md`, text, 'text/markdown')}
                >
                  <Icon name="download" size={15} /> Markdown olarak indir
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
