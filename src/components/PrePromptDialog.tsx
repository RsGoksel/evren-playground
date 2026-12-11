import { useState } from 'react'
import { fmtInt } from '../lib/format'
import { estimateTokens } from '../lib/params'
import { Dialog } from './Dialog'

const EXAMPLE = "Ör. İTÜ'de yüksek lisans öğrencisiyim; Python ve PyTorch kullanıyorum. Yanıtları Türkçe ver, kodu açıklamalı yaz."

/** Ön istem: bütün sohbetlerde ve karşılaştırmada sistem talimatından önce modele giden metin. */
export function PrePromptDialog({ value, onSave, onClose }: { value: string; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(value)
  const tokens = estimateTokens(text.trim())
  return (
    <Dialog
      title="Ön istem"
      onClose={onClose}
      footer={
        <>
          {value && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                onSave('')
                onClose()
              }}
            >
              Ön istemi kaldır
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              onSave(text.trim())
              onClose()
            }}
          >
            Kaydet
          </button>
        </>
      }
    >
      <p className="dialog__intro">
        Her istekte, sohbetin kendi sistem talimatından önce modele gider. Kendinizi, işinizi ya da yanıtları nasıl istediğinizi bir kez yazın; her
        sohbette yeniden anlatmanız gerekmez.
      </p>
      <label htmlFor="preprompt" className="visually-hidden">
        Ön istem
      </label>
      <textarea id="preprompt" className="field preprompt__field" rows={8} autoFocus placeholder={EXAMPLE} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="preprompt__meta">
        {text.trim() ? `≈ ${fmtInt(tokens)} token; her isteğin girdisine eklenir.` : 'Boş bırakılırsa hiçbir şey eklenmez.'} Bu bilgisayarda saklanır, karşılaştırmada da
        kullanılır.
      </p>
    </Dialog>
  )
}
