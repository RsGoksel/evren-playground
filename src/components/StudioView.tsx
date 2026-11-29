import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import * as store from '../lib/storage'
import { modelsForTask, type StudioSettings, type StudioTool } from '../lib/studio'
import type { EvrenModel } from '../lib/types'
import { Icon } from './Icon'
import { OcrTool } from './OcrTool'
import { Control, Segmented, SliderControl, Switch } from './SettingsPanel'
import { SpeechTool, VOICE_LABELS } from './SpeechTool'
import { TranscribeTool } from './TranscribeTool'

const TOOLS: [StudioTool, string][] = [
  ['ocr', 'Görselden metin'],
  ['tts', 'Seslendirme'],
  ['asr', 'Yazıya dökme'],
]

/** 29.11.2026 denemesi (aynı sayfa, layout açık): dots-ocr 4 blok 5,0 sn; deepseek-ocr-2 2 blok 1,4 sn. */
const OCR_NOTES: Record<string, string> = {
  'dots-ocr': 'Tabloları HTML, formülleri LaTeX olarak verir; sayfayı ayrıntılı bloklara ayırır.',
  'deepseek-ocr-2': 'Denemelerde daha hızlıydı; blokları daha kaba ayırır.',
}

const LANGUAGES: [string, string][] = [
  ['', 'Otomatik'],
  ['tr', 'Türkçe'],
  ['en', 'İngilizce'],
  ['ar', 'Arapça'],
  ['de', 'Almanca'],
  ['fr', 'Fransızca'],
  ['es', 'İspanyolca'],
  ['ru', 'Rusça'],
  ['zh', 'Çince'],
  ['ja', 'Japonca'],
]

function ModelSelect({ id, value, options, note, onChange }: { id: string; value: string; options: string[]; note?: string; onChange: (v: string) => void }) {
  return (
    <section className="section">
      <label className="section__title" htmlFor={id}>
        Model
      </label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {!options.includes(value) && <option value={value}>{value}</option>}
        {options.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      {note && <p className="control__help">{note}</p>}
    </section>
  )
}

interface Props {
  apiKey: string
  models: EvrenModel[]
  hidden: boolean
  settingsOpen: boolean
  onCloseSettings: () => void
  describeError: (err: unknown) => string
}

/** OCR, seslendirme ve yazıya dökme: ortada girdi ve çıktı, sağda araç ayarları (AI Studio düzeni). */
export function StudioView({ apiKey, models, hidden, settingsOpen, onCloseSettings, describeError }: Props) {
  const [s, setS] = useState<StudioSettings>(store.loadStudio)
  useEffect(() => store.saveStudio(s), [s])
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const patch = <K extends 'ocr' | 'tts' | 'asr'>(key: K, value: Partial<StudioSettings[K]>) => setS((cur) => ({ ...cur, [key]: { ...cur[key], ...value } }))
  const ocrModels = modelsForTask(models, 'ocr', ['dots-ocr', 'deepseek-ocr-2'])
  const ttsModels = modelsForTask(models, 'tts', ['voxcpm2'])
  const asrModels = modelsForTask(models, 'audio_transcription', ['qwen3-asr-1.7b'])

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    e.preventDefault()
    const next = (index + delta + TOOLS.length) % TOOLS.length
    setS((cur) => ({ ...cur, tool: TOOLS[next][0] }))
    tabs.current[next]?.focus()
  }

  return (
    <>
      <main className="main studio" hidden={hidden} aria-label="OCR ve ses">
        <div className="main__head main__head--tabs">
          <div className="tabs tabs--head" role="tablist" aria-label="OCR ve ses araçları">
            {TOOLS.map(([id, label], i) => (
              <button
                key={id}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`studio-tab-${id}`}
                aria-selected={s.tool === id}
                aria-controls={`studio-panel-${id}`}
                tabIndex={s.tool === id ? 0 : -1}
                onClick={() => setS((cur) => ({ ...cur, tool: id }))}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="studio__body">
          <div role="tabpanel" id="studio-panel-ocr" aria-labelledby="studio-tab-ocr" hidden={s.tool !== 'ocr'}>
            <OcrTool apiKey={apiKey} settings={s.ocr} active={!hidden && s.tool === 'ocr'} describeError={describeError} />
          </div>
          <div role="tabpanel" id="studio-panel-tts" aria-labelledby="studio-tab-tts" hidden={s.tool !== 'tts'}>
            <SpeechTool apiKey={apiKey} settings={s.tts} describeError={describeError} />
          </div>
          <div role="tabpanel" id="studio-panel-asr" aria-labelledby="studio-tab-asr" hidden={s.tool !== 'asr'}>
            <TranscribeTool apiKey={apiKey} settings={s.asr} describeError={describeError} />
          </div>
        </div>
      </main>

      <aside className="settings" data-open={settingsOpen} hidden={hidden} aria-label="Çalıştırma ayarları">
        <div className="settings__head">
          <h2>Çalıştırma ayarları</h2>
          <button type="button" className="icon-btn topbar__toggle topbar__toggle--settings" onClick={onCloseSettings} aria-label="Ayarları kapat">
            <Icon name="close" />
          </button>
        </div>

        {s.tool === 'ocr' && (
          <>
            <ModelSelect id="studio-ocr-model" value={s.ocr.model} options={ocrModels} note={OCR_NOTES[s.ocr.model]} onChange={(model) => patch('ocr', { model })} />
            <section className="section">
              <div className="switch-row section__title-row">
                <h3 className="section__title">Düzen blokları</h3>
                <Switch label="Düzen bloklarını aç" checked={s.ocr.layout} onChange={(layout) => patch('ocr', { layout })} />
              </div>
              <p className="control__help">Metni başlık, paragraf ve tablo gibi bloklara ayırır; görselde her bloğun yeri işaretlenir.</p>
            </section>
          </>
        )}

        {s.tool === 'tts' && (
          <>
            <ModelSelect id="studio-tts-model" value={s.tts.model} options={ttsModels} onChange={(model) => patch('tts', { model })} />
            <section className="section voice-picker">
              <h3 className="section__title">Ses</h3>
              <Segmented<string>
                label="Ses"
                value={s.tts.voice}
                options={Object.entries(VOICE_LABELS).map(([id, name]) => [id, name] as [string, string])}
                onChange={(voice) => patch('tts', { voice })}
              />
            </section>
            <section className="section">
              <SliderControl
                id="studio-tts-speed"
                label="Hız"
                value={s.tts.speed}
                fallback={1}
                min={0.25}
                max={4}
                step={0.05}
                decimals={2}
                help="1 normal hızdır; 0,25 ile 4 arasında."
                onChange={(speed) => patch('tts', { speed })}
              />
              <Control label="Ses tarifi" htmlFor="studio-tts-instructions" help="İngilizce yazın; ör. A calm, middle-aged male voice. Boşsa seçili ses kullanılır.">
                <textarea
                  id="studio-tts-instructions"
                  className="field"
                  rows={3}
                  placeholder="A warm, friendly female voice"
                  value={s.tts.instructions}
                  onChange={(e) => patch('tts', { instructions: e.target.value })}
                />
              </Control>
            </section>
            <section className="section">
              <Control label="Biçim">
                <Segmented<'mp3' | 'wav'>
                  label="Ses biçimi"
                  value={s.tts.format}
                  options={[
                    ['mp3', 'MP3'],
                    ['wav', 'WAV'],
                  ]}
                  onChange={(format) => patch('tts', { format })}
                />
              </Control>
              <Control label="Seed" htmlFor="studio-tts-seed" help="Aynı metin, ses ve seed aynı okumayı verir; değiştirince yeni bir okuma üretilir.">
                <div className="inline-fields">
                  <input
                    id="studio-tts-seed"
                    className="field"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="boş: rastgele"
                    value={s.tts.seed ?? ''}
                    onChange={(e) => patch('tts', { seed: e.target.value === '' ? null : Math.max(0, Math.trunc(Number(e.target.value))) })}
                  />
                  <button type="button" className="btn" onClick={() => patch('tts', { seed: Math.floor(Math.random() * 1_000_000) })}>
                    Rastgele
                  </button>
                </div>
              </Control>
            </section>
          </>
        )}

        {s.tool === 'asr' && (
          <>
            <ModelSelect id="studio-asr-model" value={s.asr.model} options={asrModels} onChange={(model) => patch('asr', { model })} />
            <section className="section">
              <Control label="Dil" htmlFor="studio-asr-language" help="Biliniyorsa seçin; otomatikte model dili kendisi bulur.">
                <select id="studio-asr-language" className="field" value={s.asr.language} onChange={(e) => patch('asr', { language: e.target.value })}>
                  {LANGUAGES.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </Control>
              <Control label="Çıktı">
                <Segmented<'json' | 'srt'>
                  label="Çıktı biçimi"
                  value={s.asr.format}
                  options={[
                    ['json', 'Düz metin'],
                    ['srt', 'SRT altyazı'],
                  ]}
                  onChange={(format) => patch('asr', { format })}
                />
              </Control>
              <Control label="İpucu" htmlFor="studio-asr-prompt" help="Özel adları ve terimleri yazın; model yazımda bunları esas alır.">
                <textarea
                  id="studio-asr-prompt"
                  className="field"
                  rows={3}
                  placeholder="EVREN, TRUBA, UHeM, Kaggle"
                  value={s.asr.prompt}
                  onChange={(e) => patch('asr', { prompt: e.target.value })}
                />
              </Control>
            </section>
          </>
        )}
      </aside>
    </>
  )
}
