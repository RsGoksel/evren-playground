import { useEffect, useState } from 'react'
import { acceptTerms, getTermsStatus, getTermsText } from '../lib/evren'
import { Dialog } from './Dialog'
import { LazyMarkdown as Markdown } from './LazyMarkdown'

interface Props {
  apiKey: string
  onAccepted: () => void
  onClose: () => void
}

/** EVREN her hesabın kullanım şartlarını bir kez kabul etmesini ister (aksi halde 403 terms_not_accepted). */
export function TermsDialog({ apiKey, onAccepted, onClose }: Props) {
  const [text, setText] = useState<string | null>(null)
  const [version, setVersion] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([getTermsStatus(apiKey), getTermsText(apiKey)])
      .then(([status, body]) => {
        setVersion(status.current_version)
        setText(body)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Şart metni alınamadı.'))
  }, [apiKey])

  async function accept() {
    if (version === null) return
    setBusy(true)
    try {
      await acceptTerms(apiKey, version)
      onAccepted()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kabul isteği başarısız oldu.')
      setBusy(false)
    }
  }

  return (
    <Dialog
      title={`EVREN kullanım şartları${version ? ` (sürüm ${version})` : ''}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Şimdi değil
          </button>
          <button className="btn btn--primary" type="button" onClick={accept} disabled={busy || version === null}>
            Şartları kabul et
          </button>
        </>
      }
    >
      <p className="dialog__intro">
        EVREN, modelleri kullanmadan önce bu şartların hesabınız adına bir kez kabul edilmesini istiyor. Kabul isteği doğrudan EVREN'e gider.
      </p>
      {error && <p className="error-text">{error}</p>}
      {text === null && !error ? <p>Şart metni yükleniyor…</p> : <div className="prose">{text && <Markdown text={text} />}</div>}
    </Dialog>
  )
}
