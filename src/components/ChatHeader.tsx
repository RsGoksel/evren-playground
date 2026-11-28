import { fmtInt, fmtTokens } from '../lib/format'
import type { ContextBreakdown } from '../lib/params'

interface Props {
  title: string
  breakdown: ContextBreakdown
  thinking: boolean
}

const MIN_VISIBLE = 1.5 // yüzde: küçük ama sıfır olmayan parçalar görünür kalsın

/** Sohbet başlığı ve AI Studio'daki gibi bağlam ölçeri; ayrıntılar tıklanınca açılır. */
export function ChatHeader({ title, breakdown, thinking }: Props) {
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
              Geçmiş, son yanıtın usage değerinden kesin olarak hesaplanır; yeni yazılanlar tahmindir. Yanıt bütçesi, ayarlardaki çıktı sınırıdır.
              {over ? ' Geçmiş ve çıktı sınırı birlikte pencereyi aşıyor.' : ''}
            </p>
          </div>
        </details>
      )}
    </div>
  )
}
