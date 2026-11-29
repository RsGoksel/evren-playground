import { fmtCR } from '../lib/cost'
import { fmtInt, fmtTokens } from '../lib/format'
import type { ContextBreakdown } from '../lib/params'
import { Icon } from './Icon'

interface Props {
  title: string
  breakdown: ContextBreakdown
  thinking: boolean
  /** Bu sohbette EVREN'in gerçekten tahsil ettiği kredi toplamı. */
  cost: number
  canExport: boolean
  onExport: (kind: 'md' | 'json') => void
}

const MIN_VISIBLE = 1.5 // yüzde: küçük ama sıfır olmayan parçalar görünür kalsın

/** Sohbet başlığı ve AI Studio'daki gibi bağlam ölçeri; ayrıntılar tıklanınca açılır. */
export function ChatHeader({ title, breakdown, thinking, cost, canExport, onExport }: Props) {
  const { system, history, draft, reserve, window, exact } = breakdown
  const used = system + history + draft
  const over = window > 0 && used + reserve > window
  const pct = (n: number) => (n > 0 && window ? Math.max(MIN_VISIBLE, (n / window) * 100) : 0)
  const rows = [
    { kind: 'system', label: 'Sistem talimatı', tokens: system },
    { kind: 'history', label: exact ? 'Geçmiş' : 'Geçmiş (tahmini)', tokens: history },
    { kind: 'draft', label: 'Yazdığınız (tahmini)', tokens: draft },
    { kind: 'reserve', label: thinking ? 'Düşünme ve yanıt bütçesi' : 'Yanıt bütçesi', tokens: reserve },
  ]

  return (
    <div className="main__head">
      <h1 className="main__title">{title}</h1>
      {window > 0 && (
        <details className="popover">
          <summary className="meter" aria-label="Bağlam penceresi ayrıntıları">
            <span className="meter__bar" aria-hidden="true">
              {rows
                .filter((r) => r.tokens > 0)
                .map((r) => (
                  <span key={r.kind} className="meter__seg" data-kind={r.kind} style={{ width: `${pct(r.tokens)}%` }} />
                ))}
            </span>
            <span className="meter__text num" data-over={over}>
              <strong>
                {exact ? '' : '≈'}
                {fmtInt(used)}
              </strong>{' '}
              / {fmtTokens(window, true)} token
            </span>
          </summary>
          <div className="popover__panel">
            <dl className="meter__legend">
              {rows.map((r) => (
                <div key={r.kind} style={{ display: 'contents' }}>
                  <dt>
                    <span className="meter__swatch meter__seg" data-kind={r.kind} />
                    {r.label}
                  </dt>
                  <dd>{fmtInt(r.tokens)}</dd>
                </div>
              ))}
              <dt>Bağlam penceresi</dt>
              <dd>{fmtInt(window)}</dd>
            </dl>
            <p>
              {exact
                ? 'Toplam, EVREN’in token sayma ucuyla modelin kendi tokenizer’ı kullanılarak hesaplandı.'
                : 'Toplam tahminidir; görsel içeren sohbetlerde ya da sayım yapılamadığında karakter sayısından tahmin edilir.'}{' '}
              Yanıt bütçesi, ayarlardaki çıktı sınırıdır.
              {over ? ' Geçmiş ve çıktı sınırı birlikte pencereyi aşıyor.' : ''}
            </p>
          </div>
        </details>
      )}
      {canExport && (
        <span className="head-cost" title="Bu sohbette EVREN'in tahsil ettiği kredi">
          {fmtCR(cost)}
        </span>
      )}
      {canExport && (
        <details className="popover">
          <summary className="icon-btn" aria-label="Sohbet seçenekleri">
            <Icon name="more" />
          </summary>
          <div className="popover__panel popover__panel--menu" role="menu">
            <button type="button" role="menuitem" className="menu-item" onClick={(e) => { onExport('md'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
              <Icon name="download" size={15} /> Markdown olarak indir
            </button>
            <button type="button" role="menuitem" className="menu-item" onClick={(e) => { onExport('json'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
              <Icon name="download" size={15} /> JSON olarak indir (görseller dahil)
            </button>
          </div>
        </details>
      )}
    </div>
  )
}
