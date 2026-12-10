import * as vscode from 'vscode'
import { serviceErrorText } from '../../src/lib/errors'
import { fmtClock, fmtCredits, fmtTokens } from '../../src/lib/format'
import type { Quota } from '../../src/lib/types'
import { getQuota } from './api'

/** Alt çubuk: bugün kullanılan token / günlük sınır ve kalan kredi. Tıklayınca Playground açılır. */
export class QuotaStatus implements vscode.Disposable {
  private readonly item = vscode.window.createStatusBarItem('evrenPlayground.quota', vscode.StatusBarAlignment.Right, 100)
  private timer: ReturnType<typeof setInterval> | undefined
  private soon: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly getKey: () => Promise<string | undefined>,
    private readonly log: vscode.LogOutputChannel,
  ) {
    this.item.name = 'EVREN kota'
    this.apply()
  }

  /** Ayar açık mı; açıksa göster ve 2 dakikada bir yenile. */
  apply(): void {
    const on = vscode.workspace.getConfiguration('evrenPlayground').get<boolean>('statusBar', true)
    clearInterval(this.timer)
    if (!on) {
      this.item.hide()
      return
    }
    void this.refresh()
    this.timer = setInterval(() => vscode.window.state.focused && void this.refresh(), 120_000)
  }

  /** Bir istek bitince birkaç saniye sonra (sayaçlar güncellensin diye) yenile. */
  refreshSoon(): void {
    clearTimeout(this.soon)
    this.soon = setTimeout(() => void this.refresh(), 3000)
  }

  async refresh(): Promise<void> {
    if (!vscode.workspace.getConfiguration('evrenPlayground').get<boolean>('statusBar', true)) return
    const key = await this.getKey()
    if (!key) {
      this.item.text = '$(key) EVREN'
      this.item.tooltip = 'EVREN API anahtarı ayarlı değil. Ayarlamak için tıklayın.'
      this.item.command = 'evrenPlayground.setApiKey'
      this.item.backgroundColor = undefined
      this.item.show()
      return
    }
    try {
      this.render(await getQuota(key))
    } catch (err) {
      this.item.text = '$(warning) EVREN'
      this.item.tooltip = `Kota okunamadı: ${serviceErrorText(err)}`
      this.item.command = 'evrenPlayground.refreshQuota'
      this.log.warn(`Kota okunamadı: ${serviceErrorText(err)}`)
      this.item.show()
    }
  }

  private render(q: Quota): void {
    const used = q.daily_used_tokens
    const limit = q.daily_limit_tokens
    const ratio = limit ? used / limit : 0
    this.item.text = `$(pulse) EVREN ${fmtTokens(used)}/${fmtTokens(limit)}  ${fmtCredits(q.remaining_cr)} CR`
    const md = new vscode.MarkdownString(undefined, true)
    md.appendMarkdown(`**EVREN kotası**\n\n`)
    md.appendMarkdown(`- Bugün: ${fmtTokens(used)} / ${fmtTokens(limit)} token, sıfırlanma ${fmtClock(q.daily_reset_at)}\n`)
    md.appendMarkdown(`- ${q.window_minutes} dakikalık pencere: ${fmtTokens(q.used_tokens)} / ${fmtTokens(q.cap)} token\n`)
    md.appendMarkdown(`- Kalan kredi: ${fmtCredits(q.remaining_cr)} CR\n`)
    md.appendMarkdown(`- Eşzamanlı istek sınırı: ${q.concurrency_limit}\n\n`)
    md.appendMarkdown(`Playground'u açmak için tıklayın.`)
    this.item.tooltip = md
    this.item.command = 'evrenPlayground.openPlayground'
    this.item.backgroundColor = ratio > 0.9 ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined
    this.item.show()
  }

  dispose(): void {
    clearInterval(this.timer)
    clearTimeout(this.soon)
    this.item.dispose()
  }
}
