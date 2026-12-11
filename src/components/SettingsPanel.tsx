import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { fmtTokens, fmtUntil } from '../lib/format'
import { THINKING_MIN_TOKENS, effortOptions, isChatModel, maxOutputFor, mergeModels, type ParamWarning } from '../lib/params'
import type { EvrenModel, OutputFormat, Settings, ThinkingMode } from '../lib/types'
import { Icon } from './Icon'

interface Props {
  models: EvrenModel[]
  settings: Settings
  learnedEffort: Record<string, string[]>
  warnings: ParamWarning[]
  open: boolean
  onChange: (patch: Partial<Settings>) => void
  /** Yoksa "Kodu al" düğmesi gösterilmez (karşılaştırma). */
  onShowCode?: () => void
  onReset: () => void
  onClose: () => void
  /** Karşılaştırma görünümü: ayarlar bu modellerin hepsine uygulanır, model sütunlarda seçilir. */
  compareModels?: EvrenModel[]
  /** Bütün sohbetlerde sistem talimatından önce giden ön istem. */
  prePrompt?: { on: boolean; onEdit: () => void }
}

/** Kıyaslama bulgusu (kenantabak/evren-llm-benchmark): ağır kodlamada glm ve qwen varsayılan eforda takılabiliyor. */
const EFFORT_TIPS: Record<string, string> = {
  'glm-5.3': 'Ağır kodlamada takılırsa medium deneyin (API bunu high olarak uygular). none düşünmeyi kapatır.',
  'qwen3.8-flash-next': 'Varsayılan xhigh. Ağır kodlamada takılırsa medium deneyin. max ve minimal desteklenmez.',
  'deepseek-v4.1-flash': 'medium, high olarak; minimal, low olarak uygulanır.',
}

const priceFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
/** Token başına liste fiyatını 1 milyon token başına okunur biçime çevirir: 5.67e-7 → "0,57". */
const perMillion = (price: number | undefined) => priceFmt.format((price ?? 0) * 1e6)

const NO_CAP = 'Seçili model bu ayarı desteklemiyor; istekte gönderilmez.'

const SCHEMA_TEMPLATE = `{
  "type": "object",
  "properties": {
    "baslik": { "type": "string" },
    "maddeler": { "type": "array", "items": { "type": "string" } }
  },
  "required": ["baslik", "maddeler"]
}`

const TOOLS_TEMPLATE = `[
  {
    "name": "hava_durumu",
    "description": "Bir şehrin anlık hava durumunu getirir",
    "parameters": {
      "type": "object",
      "properties": { "sehir": { "type": "string" } },
      "required": ["sehir"]
    }
  }
]`

export function Control({
  label,
  htmlFor,
  aside,
  disabledReason,
  help,
  warn,
  children,
}: {
  label: string
  htmlFor?: string
  aside?: ReactNode
  disabledReason?: string
  help?: string
  warn?: string
  children: ReactNode
}) {
  return (
    <div className="control" data-disabled={Boolean(disabledReason)}>
      {(label || aside) && (
        <div className="control__head">
          <label className="control__label" htmlFor={htmlFor}>
            {label}
          </label>
          {aside && <span className="control__aside">{aside}</span>}
        </div>
      )}
      {children}
      {disabledReason ? (
        <p className="control__help">{disabledReason}</p>
      ) : warn ? (
        <p className="control__help control__help--warn">{warn}</p>
      ) : help ? (
        <p className="control__help">{help}</p>
      ) : null}
    </div>
  )
}

/** AI Studio tarzı: kaydırıcı + elle yazılabilen sayı kutusu. value null ise model varsayılanı kullanılır. */
export function SliderControl({
  id,
  label,
  value,
  fallback,
  min,
  max,
  step,
  decimals = 0,
  nullable = true,
  disabledReason,
  help,
  warn,
  onChange,
}: {
  id: string
  label: string
  value: number | null
  fallback: number
  min: number
  max: number
  step: number
  decimals?: number
  nullable?: boolean
  disabledReason?: string
  help?: string
  warn?: string
  onChange: (v: number | null) => void
}) {
  const [text, setText] = useState(value === null ? '' : value.toFixed(decimals))
  useEffect(() => setText(value === null ? '' : value.toFixed(decimals)), [value, decimals])
  const shown = value ?? fallback
  const fill = ((shown - min) / (max - min)) * 100
  const disabled = Boolean(disabledReason)
  const commit = (raw: string) => {
    if (raw.trim() === '') return onChange(nullable ? null : fallback)
    const n = Number(raw.replace(',', '.'))
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, decimals ? n : Math.round(n))))
    else setText(value === null ? '' : value.toFixed(decimals))
  }
  return (
    <Control
      label={label}
      htmlFor={id}
      disabledReason={disabledReason}
      help={help}
      warn={warn}
      aside={
        nullable && value !== null && !disabled ? (
          <button type="button" className="control__reset" onClick={() => onChange(null)}>
            varsayılana dön
          </button>
        ) : undefined
      }
    >
      <div className="slider-row">
        <input
          id={id}
          className="range"
          type="range"
          min={min}
          max={max}
          step={step}
          value={shown}
          disabled={disabled}
          data-default={value === null}
          style={{ '--fill': `${fill}%` } as CSSProperties}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <input
          className="num-field"
          inputMode="decimal"
          aria-label={`${label} değeri`}
          placeholder={nullable ? 'model' : String(fallback)}
          disabled={disabled}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget.value)}
        />
      </div>
    </Control>
  )
}

export function Segmented<T extends string>({ value, options, disabled, label, onChange }: { value: T | null; options: [T, string][]; disabled?: boolean; label: string; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} disabled={disabled} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

export function Switch({ checked, disabled, label, onChange }: { checked: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} />
}

function StopInput({ stop, disabled, onChange }: { stop: string[]; disabled: boolean; onChange: (s: string[]) => void }) {
  const [text, setText] = useState('')
  const full = stop.length >= 4
  const add = () => {
    if (!text || full || stop.includes(text)) return
    onChange([...stop, text])
    setText('')
  }
  return (
    <>
      <div className="inline-fields">
        <input
          id="stop"
          className="field"
          value={text}
          disabled={disabled || full}
          placeholder={full ? 'En fazla 4 dizi' : 'ör. ###'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="btn" onClick={add} disabled={disabled || !text || full}>
          Ekle
        </button>
      </div>
      {stop.length > 0 && (
        <div className="chips">
          {stop.map((s) => (
            <span className="chip" key={s}>
              {JSON.stringify(s)}
              <button type="button" aria-label={`${s} dizisini kaldır`} onClick={() => onChange(stop.filter((x) => x !== s))}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </>
  )
}

export function SettingsPanel({ models, settings, learnedEffort, warnings, open, onChange, onShowCode, onReset, onClose, compareModels, prePrompt }: Props) {
  const chatModels = models.filter(isChatModel)
  const comparing = compareModels !== undefined
  const model = comparing ? mergeModels(compareModels, learnedEffort) : models.find((m) => m.id === settings.model)
  const caps = model?.capabilities ?? {}
  const efforts = effortOptions(model, learnedEffort)
  const maxOut = maxOutputFor(model)
  const thinkingOn = Boolean(caps.thinking) && settings.thinking !== 'off'
  const noCap = comparing ? 'Seçili modellerin hiçbiri bu ayarı desteklemiyor; istekte gönderilmez.' : NO_CAP
  const warnFor = (field: ParamWarning['field']) => warnings.find((w) => w.field === field)?.text
  const freeUntil = model?.pricing?.free_until
  const priced = (model?.pricing?.prompt_token_price ?? 0) > 0 || (model?.pricing?.completion_token_price ?? 0) > 0
  const advancedSet =
    settings.topP !== null || settings.topK !== null || settings.presencePenalty !== null || settings.frequencyPenalty !== null || settings.seed !== null || settings.stop.length > 0

  return (
    <aside className="settings" data-open={open} aria-label={comparing ? 'Ortak ayarlar' : 'Çalıştırma ayarları'}>
      <div className="settings__head">
        <h2>{comparing ? 'Ortak ayarlar' : 'Çalıştırma ayarları'}</h2>
        <button type="button" className="icon-btn topbar__toggle topbar__toggle--settings" onClick={onClose} aria-label="Ayarları kapat">
          <Icon name="close" />
        </button>
      </div>

      {comparing ? (
        <section className="section">
          <p className="section__note">
            Bu ayarlar bütün sütunlara uygulanır; model her sütunun başında seçilir. Bir modelin desteklemediği ayar o modele gönderilmez.
          </p>
        </section>
      ) : (
        <section className="section">
          <label className="section__title" htmlFor="model">
            Model
          </label>
          <select id="model" className="field" value={settings.model} onChange={(e) => onChange({ model: e.target.value, effort: null })}>
            {chatModels.length === 0 && <option value={settings.model}>{settings.model}</option>}
            {chatModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </select>
          {model && (
            <div className="model-card">
              <dl className="datasheet">
                <div>
                  <dt>Bağlam</dt>
                  <dd>{fmtTokens(model.context_length, true)} token</dd>
                </div>
                <div>
                  <dt>En büyük çıktı</dt>
                  <dd>{fmtTokens(model.default_max_output_tokens, true)} token</dd>
                </div>
                <div>
                  <dt>Görsel girdi</dt>
                  <dd data-off={!caps.vision}>{caps.vision ? `var, en fazla ${caps.max_images_per_request ?? '?'}` : 'yok'}</dd>
                </div>
                <div>
                  <dt>Düşünme</dt>
                  <dd data-off={!caps.thinking}>{caps.thinking ? (efforts.length ? `${efforts.length} efor seviyesi` : 'aç/kapat') : 'yok'}</dd>
                </div>
                <div>
                  <dt>Araç çağırma</dt>
                  <dd data-off={!caps.tools}>{caps.tools ? 'var' : 'yok'}</dd>
                </div>
                <div title="Liste fiyatı, girdi / çıktı. 10.12.2026 ölçümünde EVREN bunun 2 katını tahsil etti; gerçek tahsilat her yanıtın altında yazar.">
                  <dt>Fiyat, 1M token</dt>
                  <dd>{priced ? `${perMillion(model.pricing?.prompt_token_price)} / ${perMillion(model.pricing?.completion_token_price)} CR` : freeUntil ? `${fmtUntil(freeUntil)} ücretsiz` : 'ücretsiz'}</dd>
                </div>
              </dl>
              {(model.source_model || model.license) && (
                <p className="model-note">
                  {model.source_model}
                  {model.precision ? `, ${model.precision}` : ''}
                  {model.license ? `, lisans ${model.license}` : ''}
                </p>
              )}
              {model.id === 'auto' && <p className="model-note">EVREN isteği uygun modele yönlendirir; çalışan model yanıtın altında yazar.</p>}
            </div>
          )}
        </section>
      )}

      <section className="section">
        <label className="section__title" htmlFor="system">
          Sistem talimatı
        </label>
        <textarea id="system" className="field" rows={3} placeholder="Modelin rolü, üslubu ve kuralları" value={settings.system} onChange={(e) => onChange({ system: e.target.value })} />
        {prePrompt && (
          <p className="section__note section__note--action">
            {prePrompt.on ? 'Ön istem bu talimattan önce modele gider.' : 'Kendinizi her sohbette yeniden anlatmamak için ön istem ekleyin.'}
            <button type="button" className="btn btn--ghost btn--small" onClick={prePrompt.onEdit}>
              <Icon name="user" size={14} /> {prePrompt.on ? 'Ön istemi düzenle' : 'Ön istem ekle'}
            </button>
          </p>
        )}
      </section>

      <section className="section">
        <SliderControl
          id="temperature"
          label="Sıcaklık"
          value={settings.temperature}
          fallback={1}
          min={0}
          max={2}
          step={0.05}
          decimals={2}
          help="Düşük değer tutarlı, yüksek değer çeşitli yanıt verir."
          onChange={(v) => onChange({ temperature: v })}
        />
        <SliderControl
          id="max-tokens"
          label="Çıktı sınırı"
          value={settings.maxTokens}
          fallback={4096}
          min={256}
          max={Math.max(maxOut, settings.maxTokens)}
          step={256}
          nullable={false}
          warn={warnFor('maxTokens') ?? warnFor('context')}
          help={`Düşünme ve yanıt bu bütçeyi paylaşır; düşünürken en az ${THINKING_MIN_TOKENS} önerilir.`}
          onChange={(v) => onChange({ maxTokens: v ?? 4096 })}
        />
      </section>

      <section className="section">
        <h3 className="section__title">Düşünme</h3>
        <Control label="Düşünme modu" disabledReason={caps.thinking ? undefined : comparing ? 'Seçili modellerin hiçbiri düşünmüyor.' : 'Seçili model düşünme desteklemiyor.'}>
          <Segmented<ThinkingMode>
            label="Düşünme modu"
            value={settings.thinking}
            disabled={!caps.thinking}
            options={[
              ['default', 'Varsayılan'],
              ['on', 'Açık'],
              ['off', 'Kapalı'],
            ]}
            onChange={(thinking) => onChange({ thinking })}
          />
        </Control>
        <Control
          label="Efor"
          aside={
            settings.effort !== null && thinkingOn ? (
              <button type="button" className="control__reset" onClick={() => onChange({ effort: null })}>
                varsayılana dön
              </button>
            ) : undefined
          }
          disabledReason={!caps.reasoning_effort ? (comparing ? 'Seçili modellerin hiçbiri efor ayarını desteklemiyor.' : 'Seçili model efor ayarını desteklemiyor.') : !thinkingOn ? 'Düşünme kapalıyken efor gönderilmez.' : undefined}
          help={comparing ? 'Seçilen eforu desteklemeyen modele efor gönderilmez.' : EFFORT_TIPS[settings.model]}
        >
          <Segmented<string>
            label="Efor"
            value={settings.effort}
            disabled={!caps.reasoning_effort || !thinkingOn}
            options={(efforts.length ? efforts : ['low', 'medium', 'high']).map((e) => [e, e === 'none' ? 'yok' : e])}
            onChange={(e) => onChange({ effort: settings.effort === e ? null : e })}
          />
        </Control>
      </section>

      <section className="section">
        <h3 className="section__title">Yapılandırılmış çıktı</h3>
        <Control label="" disabledReason={caps.response_format ? undefined : noCap} warn={warnFor('schema')}>
          <Segmented<OutputFormat>
            label="Çıktı biçimi"
            value={settings.outputFormat}
            disabled={!caps.response_format}
            options={[
              ['text', 'Metin'],
              ['json_object', 'JSON'],
              ['json_schema', 'JSON şeması'],
            ]}
            onChange={(outputFormat) => onChange({ outputFormat, jsonSchema: outputFormat === 'json_schema' && !settings.jsonSchema.trim() ? SCHEMA_TEMPLATE : settings.jsonSchema })}
          />
          {settings.outputFormat === 'json_schema' && caps.response_format && (
            <textarea
              className="field code-field"
              aria-label="JSON şeması"
              rows={8}
              spellCheck={false}
              value={settings.jsonSchema}
              onChange={(e) => onChange({ jsonSchema: e.target.value })}
            />
          )}
        </Control>
      </section>

      <section className="section">
        <div className="switch-row section__title-row">
          <h3 className="section__title">Araç çağırma</h3>
          <Switch
            label="Araç çağırmayı aç"
            checked={settings.toolsEnabled && Boolean(caps.tools)}
            disabled={!caps.tools}
            onChange={(toolsEnabled) => onChange({ toolsEnabled, tools: toolsEnabled && !settings.tools.trim() ? TOOLS_TEMPLATE : settings.tools })}
          />
        </div>
        {!caps.tools ? (
          <p className="control__help">{comparing ? 'Seçili modellerin hiçbiri araç çağırmayı desteklemiyor.' : 'Seçili model araç çağırmayı desteklemiyor.'}</p>
        ) : settings.toolsEnabled ? (
          <Control label="" warn={warnFor('tools')} help="Model bir aracı çağırınca sohbette çağrı görünür; sonucu siz yazıp gönderirsiniz.">
            <textarea
              className="field code-field"
              aria-label="Fonksiyon tanımları (JSON)"
              rows={10}
              spellCheck={false}
              value={settings.tools}
              onChange={(e) => onChange({ tools: e.target.value })}
            />
          </Control>
        ) : (
          <p className="control__help">Modelin çağırabileceği fonksiyonları JSON şemasıyla tanımlayın.</p>
        )}
      </section>

      <details className="advanced" open={advancedSet}>
        <summary>Gelişmiş ayarlar</summary>
        <div className="advanced__body">
          <SliderControl id="top-p" label="Top-p" value={settings.topP} fallback={1} min={0} max={1} step={0.01} decimals={2} onChange={(v) => onChange({ topP: v })} />
          <SliderControl
            id="top-k"
            label="Top-k"
            value={settings.topK}
            fallback={40}
            min={1}
            max={200}
            step={1}
            disabledReason={caps.top_k ? undefined : noCap}
            onChange={(v) => onChange({ topK: v })}
          />
          <SliderControl
            id="presence"
            label="Varlık cezası"
            value={settings.presencePenalty}
            fallback={0}
            min={-2}
            max={2}
            step={0.1}
            decimals={1}
            help="Pozitif değer modeli yeni konulara iter."
            onChange={(v) => onChange({ presencePenalty: v })}
          />
          <SliderControl
            id="frequency"
            label="Sıklık cezası"
            value={settings.frequencyPenalty}
            fallback={0}
            min={-2}
            max={2}
            step={0.1}
            decimals={1}
            help="Pozitif değer tekrarları azaltır."
            onChange={(v) => onChange({ frequencyPenalty: v })}
          />
          <Control label="Seed" htmlFor="seed" disabledReason={caps.seed ? undefined : noCap} help="Aynı seed ve ayarlarla yanıtlar daha tekrarlanabilir olur.">
            <div className="inline-fields">
              <input
                id="seed"
                className="field"
                type="number"
                inputMode="numeric"
                placeholder="boş: rastgele"
                disabled={!caps.seed}
                value={settings.seed ?? ''}
                onChange={(e) => onChange({ seed: e.target.value === '' ? null : Math.trunc(Number(e.target.value)) })}
              />
              <button type="button" className="btn" disabled={!caps.seed} onClick={() => onChange({ seed: Math.floor(Math.random() * 1_000_000) })}>
                Rastgele
              </button>
            </div>
          </Control>
          <Control label="Durdurma dizileri" htmlFor="stop" disabledReason={caps.stop ? undefined : noCap} help="Model bu dizilerden birini yazınca durur.">
            <StopInput stop={settings.stop} disabled={!caps.stop} onChange={(stop) => onChange({ stop })} />
          </Control>
        </div>
      </details>

      <div className="settings__actions">
        {onShowCode && (
          <button type="button" className="btn" onClick={onShowCode}>
            <Icon name="code" size={16} /> Kodu al
          </button>
        )}
        <button type="button" className="btn btn--ghost" onClick={onReset}>
          Ayarları sıfırla
        </button>
      </div>
    </aside>
  )
}
