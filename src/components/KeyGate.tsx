import { useState, type FormEvent } from 'react'
import { EvrenError, listModels } from '../lib/evren'
import type { EvrenModel } from '../lib/types'
import { Icon, Mark } from './Icon'

interface Props {
  notice?: string | null
  onConnect: (key: string, remember: boolean, models: EvrenModel[]) => void
}

export function KeyGate({ notice, onConnect }: Props) {
  const [key, setKey] = useState('')
  const [visible, setVisible] = useState(false)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(notice ?? null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = key.trim()
    if (!trimmed) return
    setBusy(true)
    setError(null)
    try {
      const models = await listModels(trimmed)
      onConnect(trimmed, remember, models)
    } catch (err) {
      if (err instanceof EvrenError && err.status === 401) {
        setError('Anahtar kabul edilmedi. EVREN → API Anahtarları sayfasındaki "LLM Çıkarım" anahtarını yapıştırın.')
      } else if (err instanceof EvrenError && err.termsRequired) {
        onConnect(trimmed, remember, [])
      } else if (err instanceof EvrenError) {
        setError(`EVREN yanıtı: ${err.message}`)
      } else {
        setError("EVREN'e ulaşılamadı. İnternet bağlantınızı ve yerel sunucunun açık olduğunu kontrol edin.")
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="gate">
      <div className="gate__panel">
        <Mark size={40} className="gate__mark" />
        <h1>EVREN Playground</h1>
        <p className="gate__lead">EVREN modelleriyle sohbet edin; bağlam penceresini, düşünme eforunu ve bütün istek ayarlarını tek ekranda görün.</p>
        {/* Şifre alanı değil: tarayıcı şifre yöneticileri anahtarı bir giriş şifresi sanıp kaydetmeyi önermesin. */}
        <form onSubmit={submit} autoComplete="off">
          <label htmlFor="api-key">EVREN API anahtarı</label>
          <div className="key-row">
            <input
              id="api-key"
              name="evren-api-anahtari"
              className="field key-field"
              data-visible={visible}
              type="text"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              data-form-type="other"
              placeholder="evren_llm_…"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              autoFocus
            />
            <button type="button" className="icon-btn" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Anahtarı gizle' : 'Anahtarı göster'}>
              <Icon name={visible ? 'eyeOff' : 'eye'} size={16} />
            </button>
          </div>
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Bu tarayıcıda hatırla
          </label>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn--primary btn--block" type="submit" disabled={busy || !key.trim()}>
            {busy ? 'Bağlanılıyor…' : 'Bağlan'}
          </button>
        </form>
        <div className="gate__fine">
          <p>Anahtar yalnız bu bilgisayarda saklanır ve yalnız EVREN'e gönderilir; istekler bilgisayarınızda çalışan yerel sunucudan geçer.</p>
          <p>
            Anahtarınız yoksa{' '}
            <a href="https://evren.ssyz.org.tr/api-keys" target="_blank" rel="noopener noreferrer">
              evren.ssyz.org.tr/api-keys
            </a>{' '}
            sayfasından "LLM Çıkarım" sınıfında oluşturun.
          </p>
          <p>Resmi olmayan, açık kaynaklı bir topluluk aracıdır; EVREN ile bağlantısı yoktur.</p>
        </div>
      </div>
    </main>
  )
}
