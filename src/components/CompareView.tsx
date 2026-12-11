import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useStableHandler } from '../hooks/useStableHandler'
import { MAX_COLUMNS, bestIndexes, createLimiter, nextModel, timeAxis, type CompareColumn } from '../lib/compare'
import { estimateCost, fmtCR, priceInfo } from '../lib/cost'
import { distinctRoute, fmtInt, fmtSeconds, fmtTokens, fmtUntil } from '../lib/format'
import { buildChatBody, estimateTokens, isChatModel, maxOutputFor, withPrePrompt } from '../lib/params'
import { runCompletion, snapshotPatch } from '../lib/runner'
import type { AttachedFile, ChatMessage, EvrenModel, MessageStats, RateHeaders, Settings } from '../lib/types'
import { Composer, type ComposerAction } from './Composer'
import { Icon } from './Icon'
import { LazyMarkdown as Markdown } from './LazyMarkdown'
import { CopyButton, Thinking, ToolCalls, finishNotice } from './MessageParts'

/** 29.11.2026 /v1/quota: hesap başına 8, model başına 2 eşzamanlı istek. Fazlası sırada bekler. */
const PER_MODEL_LIMIT = 2

const STARTERS = [
  'Bir Türk atasözünü açıkla ve günlük hayattan bir örnek ver.',
  'Python ile bir listedeki yinelenen öğeleri sırayı bozmadan kaldıran bir fonksiyon yaz.',
  'Saatte 90 km giden bir tren 2 saat 40 dakikada kaç km yol alır? Adım adım çöz.',
]

type LaneStatus = 'queued' | 'waiting' | 'writing' | 'done' | 'error' | 'stopped'

interface Lane {
  /** Şeridin zaman başlangıcı (performance.now). Birlikte gönderilen şeritlerde aynıdır. */
  t0: number
  status: LaneStatus
  /** t0'dan itibaren ms. */
  sentAt?: number
  firstAt?: number
  endAt?: number
  message: ChatMessage
}

export interface ComparePrompt {
  text: string
  images: string[]
  files: AttachedFile[]
  settings: Settings
}

const isActive = (s: LaneStatus) => s === 'queued' || s === 'waiting' || s === 'writing'

function emptyReply(id: string, model: string): ChatMessage {
  return { id, role: 'assistant', content: '', pending: true, stats: { ms: 0, model } }
}

// ——— Yarış tablosu: her model bir satır; çubuk ilk tokene kadar beklemeyi ve yazmayı ortak eksende gösterir ———

interface Row {
  column: CompareColumn
  lane: Lane
  start?: number
  first?: number
  end?: number
}

/** opt: dar tabloda gizlenen ikincil sütun (değer yanıt sütununda da yazar). */
function Cell({ best, opt, children }: { best?: boolean; opt?: boolean; children: ReactNode }) {
  return (
    <td className={opt ? 'race__num race__opt' : 'race__num'} data-best={best || undefined}>
      {best && <span className="race__dot" aria-hidden="true" />}
      {children}
      {best && <span className="visually-hidden"> (en iyi)</span>}
    </td>
  )
}

function RaceBoard({ columns, lanes }: { columns: CompareColumn[]; lanes: Record<string, Lane> }) {
  const active = Object.values(lanes).some((l) => isActive(l.status))
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (!active) return
    setNow(performance.now())
    const t = setInterval(() => setNow(performance.now()), 100)
    return () => clearInterval(t)
  }, [active])

  const rows: Row[] = columns.flatMap((column) => {
    const lane = lanes[column.key]
    if (!lane) return []
    const live = lane.status === 'waiting' || lane.status === 'writing' ? Math.max(0, now - lane.t0) : undefined
    return [{ column, lane, start: lane.sentAt, first: lane.firstAt, end: lane.endAt ?? live }]
  })
  if (!rows.length) return null

  const axis = timeAxis(Math.max(0, ...rows.map((r) => r.end ?? 0)))
  const pct = (ms: number) => `${(ms / axis.max) * 100}%`
  const done = rows.map((r) => (r.lane.status === 'done' ? r.lane.message.stats : undefined))
  const pick = (f: (s: MessageStats) => number | undefined) => done.map((s) => (s ? f(s) : undefined))
  const costs = pick((s) => (s.creditsCharged !== undefined ? Number(s.creditsCharged) || 0 : undefined))
  const best = {
    ttft: bestIndexes(pick((s) => s.ttftMs), 'low'),
    speed: bestIndexes(pick((s) => s.tokensPerSec), 'high'),
    total: bestIndexes(pick((s) => s.ms), 'low'),
    cost: costs.some((c) => (c ?? 0) > 0) ? bestIndexes(costs, 'low') : new Set<number>(),
  }

  return (
    <figure className="race">
      <figcaption className="race__legend">
        <span>
          <i className="race__swatch" data-kind="wait" aria-hidden="true" />
          İlk tokene kadar bekleme
        </span>
        <span>
          <i className="race__swatch" data-kind="write" aria-hidden="true" />
          Yazma
        </span>
        {(best.ttft.size > 0 || best.speed.size > 0 || best.total.size > 0) && (
          <span>
            <i className="race__dot" aria-hidden="true" />
            En iyi değer
          </span>
        )}
      </figcaption>
      <table className="race__table">
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col" className="race__lane-head">
                <span className="visually-hidden">Zaman şeridi</span>
              </th>
              <th scope="col">İlk token</th>
              <th scope="col" className="race__opt">
                Hız
              </th>
              <th scope="col">Süre</th>
              <th scope="col" className="race__opt">
                Çıktı
              </th>
              <th scope="col" className="race__opt">
                Maliyet
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const s = r.lane.message.stats
              const isDone = r.lane.status === 'done'
              const waitEnd = r.first ?? r.end
              const wait = r.start !== undefined && waitEnd !== undefined ? waitEnd - r.start : undefined
              const write = r.first !== undefined && r.end !== undefined ? r.end - r.first : undefined
              const summary = [
                wait !== undefined ? `ilk tokene kadar ${fmtSeconds(wait)}` : r.lane.status === 'queued' ? 'sırada' : '',
                write !== undefined ? `yazma ${fmtSeconds(write)}` : '',
              ]
                .filter(Boolean)
                .join(', ')
              return (
                <tr key={r.column.key} data-status={r.lane.status}>
                  <th scope="row" className="race__model">
                    {s?.model ?? r.column.model}
                    {s && distinctRoute(s.model, s.routedModel) && <small>{s.routedModel}</small>}
                  </th>
                  <td className="race__lane">
                    <div className="race__track" role="img" tabIndex={0} aria-label={`${r.column.model}: ${summary || 'başlamadı'}`}>
                      {axis.ticks.map((t) => (
                        <span key={t} className="race__grid" style={{ left: pct(t) }} aria-hidden="true" />
                      ))}
                      {r.start !== undefined && waitEnd !== undefined && (
                        <span
                          className="race__seg"
                          data-kind="wait"
                          data-end={r.first === undefined || undefined}
                          style={{ left: pct(r.start), width: pct(Math.max(0, waitEnd - r.start)) }}
                        />
                      )}
                      {r.first !== undefined && r.end !== undefined && (
                        <span className="race__seg" data-kind="write" data-end style={{ left: pct(r.first), width: pct(Math.max(0, r.end - r.first)) }} />
                      )}
                      {r.lane.status === 'queued' && <span className="race__queued">sırada</span>}
                      {summary && (
                        <span className="race__tip" role="presentation" style={{ '--x': pct(r.end ?? 0) } as CSSProperties}>
                          {wait !== undefined && (
                            <span>
                              <strong>{fmtSeconds(wait)}</strong> ilk tokene kadar
                            </span>
                          )}
                          {write !== undefined && (
                            <span>
                              <strong>{fmtSeconds(write)}</strong> yazma
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </td>
                  <Cell best={best.ttft.has(i)}>{isDone && s?.ttftMs !== undefined ? fmtSeconds(s.ttftMs) : wait !== undefined && r.first !== undefined ? fmtSeconds(wait) : '—'}</Cell>
                  <Cell opt best={best.speed.has(i)}>{isDone && s?.tokensPerSec ? `${fmtInt(Math.round(s.tokensPerSec))} token/sn` : '—'}</Cell>
                  <Cell best={best.total.has(i)}>
                    {r.lane.status === 'error' ? (
                      <span className="race__fail">başarısız</span>
                    ) : isDone && s ? (
                      fmtSeconds(s.ms)
                    ) : r.lane.status === 'stopped' ? (
                      'durduruldu'
                    ) : r.end !== undefined && r.start !== undefined ? (
                      <span className="race__live">{fmtSeconds(r.end - r.start)}</span>
                    ) : (
                      '—'
                    )}
                  </Cell>
                  <Cell opt>{isDone && s?.completionTokens !== undefined ? fmtInt(s.completionTokens) : '—'}</Cell>
                  <Cell opt best={best.cost.has(i)}>{isDone && s?.creditsCharged !== undefined ? fmtCR(Number(s.creditsCharged) || 0) : '—'}</Cell>
                </tr>
              )
            })}
          </tbody>
          <tfoot aria-hidden="true">
            <tr>
              <td />
              <td className="race__lane">
                <div className="race__axis">
                  {axis.ticks.map((t) => (
                    <span key={t} style={{ left: pct(t) }}>
                      {t === 0 ? '0' : fmtSeconds(t)}
                    </span>
                  ))}
                </div>
              </td>
              <td />
              <td className="race__opt" />
              <td />
              <td className="race__opt" />
              <td className="race__opt" />
            </tr>
          </tfoot>
      </table>
    </figure>
  )
}

// ——— Sütunlar ———

function ModelSheet({ model }: { model: EvrenModel | undefined }) {
  if (!model) return <p className="ccol__note">Model bilgisi yükleniyor.</p>
  const caps = model.capabilities ?? {}
  return (
    <dl className="datasheet ccol__sheet">
      <div>
        <dt>Bağlam</dt>
        <dd>{fmtTokens(model.context_length, true)} token</dd>
      </div>
      <div>
        <dt>En büyük çıktı</dt>
        <dd>{fmtTokens(model.default_max_output_tokens, true)} token</dd>
      </div>
      <div>
        <dt>Düşünme</dt>
        <dd data-off={!caps.thinking}>{caps.thinking ? 'var' : 'yok'}</dd>
      </div>
      <div>
        <dt>Görsel girdi</dt>
        <dd data-off={!caps.vision}>{caps.vision ? 'var' : 'yok'}</dd>
      </div>
      <div>
        <dt>Araç çağırma</dt>
        <dd data-off={!caps.tools}>{caps.tools ? 'var' : 'yok'}</dd>
      </div>
    </dl>
  )
}

interface ColumnProps {
  column: CompareColumn
  index: number
  lane: Lane | undefined
  model: EvrenModel | undefined
  chatModels: EvrenModel[]
  canRemove: boolean
  locked: boolean
  canRun: boolean
  imagesSent: boolean
  onModel: (key: string, model: string) => void
  onRemove: (key: string) => void
  onRun: (key: string) => void
  onToChat: (key: string) => void
}

const Column = memo(function Column({ column, index, lane, model, chatModels, canRemove, locked, canRun, imagesSent, onModel, onRemove, onRun, onToChat }: ColumnProps) {
  const m = lane?.message
  const notice = m && !m.toolCalls?.length ? finishNotice(m) : null
  const selectId = `ccol-${column.key}`
  return (
    <section className="ccol" aria-label={`${index + 1}. sütun: ${column.model}`} aria-busy={m?.pending}>
      <header className="ccol__head">
        <label className="visually-hidden" htmlFor={selectId}>
          {index + 1}. sütunun modeli
        </label>
        <select id={selectId} className="field ccol__model" value={column.model} disabled={locked} onChange={(e) => onModel(column.key, e.target.value)}>
          {!chatModels.some((cm) => cm.id === column.model) && <option value={column.model}>{column.model}</option>}
          {chatModels.map((cm) => (
            <option key={cm.id} value={cm.id}>
              {cm.id}
            </option>
          ))}
        </select>
        {canRemove && (
          <button type="button" className="icon-btn" aria-label={`${column.model} sütununu kaldır`} title="Sütunu kaldır" disabled={locked} onClick={() => onRemove(column.key)}>
            <Icon name="close" size={16} />
          </button>
        )}
      </header>
      <div className="ccol__body">
        {!m ? (
          <ModelSheet model={model} />
        ) : (
          <>
            {imagesSent && !model?.capabilities?.vision && <p className="ccol__note">Bu model görsel almıyor; yalnız metin gönderildi.</p>}
            {lane.status === 'queued' && <p className="ccol__note">Sırada. Aynı model en fazla {PER_MODEL_LIMIT} isteği aynı anda yanıtlar.</p>}
            <Thinking message={m} />
            <div className="prose">
              {m.content ? <Markdown text={m.content} /> : null}
              {m.pending && lane.status !== 'queued' && !m.reasoning && !m.content && !m.toolCalls?.length && <span className="cursor" aria-hidden="true" />}
            </div>
            {m.toolCalls && m.toolCalls.length > 0 && <ToolCalls calls={m.toolCalls} />}
            {m.error && (
              <div className="notice" role="alert">
                <strong>İstek başarısız.</strong> {m.error}
              </div>
            )}
            {notice && <div className="notice notice--info">{notice}</div>}
          </>
        )}
      </div>
      {m && !m.pending ? (
        <footer className="ccol__foot">
          {m.content && <CopyButton text={m.content} />}
          {!m.error && (m.content || m.toolCalls?.length) ? (
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onToChat(column.key)}>
              <Icon name="chat" size={15} /> Sohbete aktar
            </button>
          ) : null}
          {(m.error || lane?.status === 'stopped') && (
            <button type="button" className="btn btn--ghost btn--small" disabled={locked} onClick={() => onRun(column.key)}>
              <Icon name="refresh" size={15} /> Yeniden dene
            </button>
          )}
        </footer>
      ) : !m && canRun ? (
        <footer className="ccol__foot">
          <button type="button" className="btn btn--ghost btn--small" onClick={() => onRun(column.key)}>
            <Icon name="refresh" size={15} /> Bu modelde de çalıştır
          </button>
        </footer>
      ) : null}
    </section>
  )
})

// ——— Görünüm ———

interface Props {
  apiKey: string
  models: EvrenModel[]
  columns: CompareColumn[]
  onColumns: (next: CompareColumn[]) => void
  /** Ortak ayarlar (sağ panel); model sütunlardan gelir. */
  settings: Settings
  /** Ön istem bütün sütunlarda sistem talimatından önce gider. */
  prePrompt: string
  composerActions?: ComposerAction[]
  learnedEffort: Record<string, string[]>
  priceScale: number
  concurrencyLimit: number
  hidden: boolean
  describeError: (err: unknown, settings: Settings) => string
  onHeaders: (rate: RateHeaders) => void
  onCharged: (stats: MessageStats, model: EvrenModel | undefined) => void
  /** Bir gönderimin bütün şeritleri bittiğinde (kota bir kez yenilensin diye). */
  onSettled: () => void
  onToChat: (prompt: ComparePrompt, reply: ChatMessage) => void
}

export function CompareView({
  apiKey,
  models,
  columns,
  onColumns,
  settings,
  prePrompt,
  composerActions,
  learnedEffort,
  priceScale,
  concurrencyLimit,
  hidden,
  describeError,
  onHeaders,
  onCharged,
  onSettled,
  onToChat,
}: Props) {
  const [lanes, setLanes] = useState<Record<string, Lane>>({})
  const [prompt, setPrompt] = useState<ComparePrompt | null>(null)
  const [draft, setDraft] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  const chatModels = useMemo(() => models.filter(isChatModel), [models])
  const columnModels = columns.map((c) => models.find((m) => m.id === c.model))
  const busy = Object.values(lanes).some((l) => isActive(l.status))
  const totalCost = Object.values(lanes).reduce((sum, l) => sum + (Number(l.message.stats?.creditsCharged ?? 0) || 0), 0)
  const charged = Object.values(lanes).some((l) => l.message.stats?.creditsCharged !== undefined)

  const patchLane = (key: string, id: string, patch: Partial<Lane>, msg?: Partial<ChatMessage>) =>
    setLanes((ls) => {
      const lane = ls[key]
      if (!lane || lane.message.id !== id) return ls
      return { ...ls, [key]: { ...lane, ...patch, message: msg ? { ...lane.message, ...msg } : lane.message } }
    })

  async function runLane(column: CompareColumn, id: string, t0: number, p: ComparePrompt, signal: AbortSignal) {
    if (signal.aborted) {
      patchLane(column.key, id, { status: 'stopped' }, { pending: false })
      return
    }
    const model = models.find((m) => m.id === column.model)
    const runSettings: Settings = { ...p.settings, model: column.model, maxTokens: Math.min(p.settings.maxTokens, maxOutputFor(model)) }
    const user: ChatMessage = { id: 'istem', role: 'user', content: p.text, images: p.images.length ? p.images : undefined, files: p.files.length ? p.files : undefined }
    const body = buildChatBody(withPrePrompt(runSettings, prePrompt), model, [user], { learnedEffort })
    patchLane(column.key, id, { status: 'waiting', sentAt: performance.now() - t0 })
    try {
      const { snapshot, stats } = await runCompletion(
        apiKey,
        body,
        column.model,
        {
          onHeaders,
          onFirstToken: (at) => patchLane(column.key, id, { status: 'writing', firstAt: at - t0 }),
          onUpdate: (snap) => patchLane(column.key, id, {}, snapshotPatch(snap)),
        },
        signal,
      )
      patchLane(
        column.key,
        id,
        { status: stats.finishReason === 'stopped' ? 'stopped' : 'done', endAt: performance.now() - t0 },
        { ...snapshotPatch(snapshot), pending: false, stats },
      )
      onCharged(stats, model)
    } catch (err) {
      patchLane(column.key, id, { status: 'error', endAt: performance.now() - t0 }, { pending: false, error: describeError(err, runSettings) })
    }
  }

  function launch(targets: CompareColumn[], p: ComparePrompt) {
    const controller = new AbortController()
    abortRef.current = controller
    const t0 = performance.now()
    const ids = new Map(targets.map((c) => [c.key, crypto.randomUUID()]))
    setLanes((ls) => {
      const next = { ...ls }
      for (const c of targets) next[c.key] = { t0, status: 'queued', message: emptyReply(ids.get(c.key)!, c.model) }
      return next
    })
    const limiter = createLimiter(concurrencyLimit, PER_MODEL_LIMIT)
    void Promise.all(targets.map((c) => limiter.run(c.model, () => runLane(c, ids.get(c.key)!, t0, p, controller.signal)))).finally(() => {
      if (abortRef.current === controller) abortRef.current = null
      onSettled()
    })
  }

  function send(text: string, images: string[], files: AttachedFile[]) {
    if (busy || !apiKey) return
    const p: ComparePrompt = { text, images, files, settings }
    setPrompt(p)
    setDraft('')
    setLanes({})
    launch(columns, p)
  }

  function runOne(key: string) {
    const column = columns.find((c) => c.key === key)
    if (!column || !prompt || busy) return
    launch([column], prompt)
  }

  const dropLane = (key: string) =>
    setLanes((ls) => {
      if (!ls[key]) return ls
      const next = { ...ls }
      delete next[key]
      return next
    })

  const chatIds = chatModels.map((m) => m.id)
  const vision = columnModels.some((m) => m?.capabilities?.vision)
  const maxImages = Math.min(4, ...columnModels.flatMap((m) => (m?.capabilities?.vision ? [m.capabilities.max_images_per_request ?? 4] : [])))
  const infos = columnModels.map((m) => priceInfo(m))
  let costHint: string
  if (infos.every((i) => i.free)) {
    const until = infos.map((i) => i.freeUntil).filter((d): d is string => Boolean(d)).sort()[0]
    costHint = until ? `${fmtUntil(until)} ücretsiz` : 'Ücretsiz'
  } else {
    const tokens = estimateTokens(withPrePrompt(settings, prePrompt).system) + estimateTokens(draft)
    const max = columnModels.reduce((sum, m) => sum + (estimateCost(m, tokens, Math.min(settings.maxTokens, maxOutputFor(m)), priceScale)?.max ?? 0), 0)
    costHint = `≈ en çok ${fmtCR(max)}`
  }

  // Sütunlar memo'lu: geri çağrıların kimliği sabit kalmalı ki akan sütun dışındakiler yeniden çizilmesin.
  const changeModel = useStableHandler((key: string, model: string) => {
    onColumns(columns.map((c) => (c.key === key ? { ...c, model } : c)))
    dropLane(key)
  })
  const removeColumn = useStableHandler((key: string) => {
    onColumns(columns.filter((c) => c.key !== key))
    dropLane(key)
  })
  const runColumn = useStableHandler(runOne)
  const toChat = useStableHandler((key: string) => {
    const reply = lanes[key]?.message
    if (prompt && reply) onToChat(prompt, reply)
  })

  return (
    <main className="main compare" hidden={hidden} aria-label="Modelleri karşılaştır">
      <div className="main__head">
        <h1 className="main__title">Modelleri karşılaştır</h1>
        {charged && (
          <span className="head-cost" title="Bu karşılaştırmada EVREN'in tahsil ettiği kredi">
            {fmtCR(totalCost)}
          </span>
        )}
        <button
          type="button"
          className="btn btn--small"
          disabled={busy || columns.length >= MAX_COLUMNS || !chatIds.length}
          title={columns.length >= MAX_COLUMNS ? `En fazla ${MAX_COLUMNS} model` : undefined}
          onClick={() => {
            const model = nextModel(columns, chatIds)
            if (model) onColumns([...columns, { key: crypto.randomUUID(), model }])
          }}
        >
          <Icon name="plus" size={15} /> Model ekle
        </button>
      </div>

      {prompt && Object.keys(lanes).length > 0 && (
        <div className="compare__prompt">
          <p>{prompt.text || (prompt.files.length ? 'Yalnız dosya gönderildi.' : 'Yalnız görsel gönderildi.')}</p>
          {prompt.files.length > 0 && (
            <ul className="msg__files" aria-label="Gönderilen dosyalar">
              {prompt.files.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <Icon name="file" size={14} /> {f.name}
                </li>
              ))}
            </ul>
          )}
          {prompt.images.length > 0 && (
            <div className="compare__thumbs">
              {prompt.images.map((src, i) => (
                <img key={i} src={src} alt={`Gönderilen görsel ${i + 1}`} />
              ))}
            </div>
          )}
        </div>
      )}
      {Object.keys(lanes).length ? (
        <RaceBoard columns={columns} lanes={lanes} />
      ) : (
        <div className="compare__intro">
          <p>
            Aynı istem bütün sütunlara aynı anda gider ve yanıtlar yan yana akar. Gönderince üstte her modelin ilk tokene kadar ne kadar beklettiği
            ve yanıtı ne kadar sürede yazdığı aynı zaman ekseninde görünür.
          </p>
          <ul className="starter-list">
            {STARTERS.map((s) => (
              <li key={s}>
                <button type="button" className="starter" onClick={() => setDraft(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="ccols" style={{ '--cols': columns.length } as CSSProperties}>
        {columns.map((column, i) => (
          <Column
            key={column.key}
            column={column}
            index={i}
            lane={lanes[column.key]}
            model={columnModels[i]}
            chatModels={chatModels}
            canRemove={columns.length > 2}
            locked={busy}
            canRun={Boolean(prompt) && !busy}
            imagesSent={Boolean(prompt?.images.length)}
            onModel={changeModel}
            onRemove={removeColumn}
            onRun={runColumn}
            onToChat={toChat}
          />
        ))}
      </div>

      <Composer
        inputId="compare-composer"
        placeholder="Bütün modellere gidecek istemi yazın"
        sendLabel="Hepsine gönder"
        draft={draft}
        onDraft={setDraft}
        busy={busy}
        modelId="Seçili modeller"
        vision={vision}
        maxImages={maxImages}
        visionModels={[]}
        onSwitchModel={() => {}}
        onSend={send}
        onStop={() => abortRef.current?.abort()}
        costHint={costHint}
        actions={composerActions}
      />
    </main>
  )
}
