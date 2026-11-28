import { useMemo, useState } from 'react'
import { curlSnippet, javascriptSnippet, pythonSnippet } from '../lib/codegen'
import { Dialog } from './Dialog'

const TABS = [
  { id: 'curl', label: 'curl', make: curlSnippet },
  { id: 'python', label: 'Python', make: pythonSnippet },
  { id: 'js', label: 'JavaScript', make: javascriptSnippet },
] as const

export function CodeDialog({ body, onClose }: { body: Record<string, unknown>; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('python')
  const [copied, setCopied] = useState(false)
  const code = useMemo(() => TABS.find((t) => t.id === tab)!.make(body), [tab, body])

  async function copy() {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Dialog
      title="Bu isteğin kodu"
      onClose={onClose}
      footer={
        <button className="btn btn--primary" type="button" onClick={copy}>
          {copied ? 'Kopyalandı' : 'Kodu kopyala'}
        </button>
      }
    >
      <p className="dialog__intro">
        Geçerli model, ayarlar ve konuşma geçmişiyle aynı isteği yapar. Anahtarı <code>EVREN_API_KEY</code> ortam değişkeninden okur.
      </p>
      <div className="tabs" role="tablist" aria-label="Dil">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <pre className="codeblock" tabIndex={0}>
        {code}
      </pre>
    </Dialog>
  )
}
