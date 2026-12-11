import { fmtCR } from '../lib/cost'
import { fmtClock, fmtCredits, fmtTokens } from '../lib/format'
import type { Theme } from '../lib/storage'
import type { Quota, RateHeaders } from '../lib/types'
import { Icon, Mark } from './Icon'

interface Props {
  quota: Quota | null
  rate: RateHeaders
  theme: Theme
  onTheme: (t: Theme) => void
  onToggleSidebar: () => void
  /** Kenar çubuğu görünüyor mu (düğmenin etiketi ve basılı durumu için). */
  sidebarShown: boolean
  onToggleSettings: () => void
  onForgetKey: () => void
  /** Bu tarayıcıda bugün tahsil edilen kredi. */
  spentToday: number
}

function Gauge({ label, value, ratio, title }: { label: string; value: string; ratio?: number; title?: string }) {
  return (
    <div className="gauge" title={title}>
      <span className="gauge__label">{label}</span>
      <span className="gauge__value">{value}</span>
      {ratio !== undefined && (
        <span className="gauge__bar" aria-hidden="true">
          <span className="gauge__fill" data-level={ratio > 0.85 ? 'high' : 'ok'} style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%` }} />
        </span>
      )}
    </div>
  )
}

export function TopBar({ quota, rate, theme, onTheme, onToggleSidebar, sidebarShown, onToggleSettings, onForgetKey, spentToday }: Props) {
  const dailyLimit = rate.dailyLimit ?? quota?.daily_limit_tokens
  const dailyRemaining = rate.dailyRemaining ?? quota?.daily_remaining_tokens
  const dailyUsedRatio = dailyLimit && dailyRemaining !== undefined ? 1 - dailyRemaining / dailyLimit : undefined
  const nextTheme: Theme = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark'
  const themeLabel = theme === 'dark' ? 'Koyu tema' : theme === 'light' ? 'Açık tema' : 'Sistem teması'

  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn topbar__sidebar"
        onClick={onToggleSidebar}
        aria-pressed={sidebarShown}
        aria-label={sidebarShown ? 'Kenar çubuğunu gizle' : 'Kenar çubuğunu göster'}
        title={sidebarShown ? 'Kenar çubuğunu gizle' : 'Kenar çubuğunu göster'}
      >
        <Icon name="sidebar" />
      </button>
      <div className="topbar__brand">
        <Mark size={24} />
        <span className="topbar__name">EVREN Playground</span>
      </div>
      <div className="gauges" aria-label="Kota">
        <Gauge
          label="Günlük token"
          value={dailyRemaining !== undefined ? `${fmtTokens(dailyRemaining)} kaldı` : '—'}
          ratio={dailyUsedRatio}
          title={quota ? `Günlük ${fmtTokens(quota.daily_limit_tokens)} token; sıfırlanma ${fmtClock(quota.daily_reset_at)}` : undefined}
        />
        <Gauge
          label={`${quota?.window_minutes ?? 5} dk pencere`}
          value={quota ? `${fmtTokens(quota.used_tokens)} / ${fmtTokens(quota.cap)}` : '—'}
          ratio={quota?.usage_ratio}
          title={quota ? `Kısa süreli token penceresi; sıfırlanma ${fmtClock(quota.reset_at)}` : undefined}
        />
        <Gauge
          label="Kredi"
          value={`${fmtCredits(rate.creditsRemaining ?? quota?.remaining_cr)} CR`}
          title={`Bugün bu tarayıcıda harcanan: ${fmtCR(spentToday)}`}
        />
        {quota?.model_concurrency_limit != null && (
          <Gauge
            label="Eşzamanlı"
            value={`${quota.model_concurrent_requests ?? 0} / ${quota.model_concurrency_limit}`}
            title={`Bu model için en fazla ${quota.model_concurrency_limit}, hesap genelinde ${quota.concurrency_limit} eşzamanlı istek`}
          />
        )}
      </div>
      <span className="topbar__sep" aria-hidden="true" />
      <button type="button" className="icon-btn" onClick={() => onTheme(nextTheme)} aria-label={`${themeLabel}; değiştir`} title={themeLabel}>
        <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
      </button>
      <button type="button" className="icon-btn" onClick={onForgetKey} aria-label="Anahtarı değiştir" title="Anahtarı değiştir">
        <Icon name="key" />
      </button>
      <button type="button" className="icon-btn topbar__toggle topbar__toggle--settings" onClick={onToggleSettings} aria-label="Ayarlar">
        <Icon name="sliders" />
      </button>
    </header>
  )
}
