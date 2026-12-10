import * as vscode from 'vscode'
import { serviceErrorText } from '../../src/lib/errors'
import { listModels } from './api'
import { useWithClaudeCode } from './claudeCode'
import { PlaygroundPanel } from './panel'
import { EvrenChatProvider } from './provider'
import { QuotaStatus } from './status'

const SECRET = 'evren.apiKey'

export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('EVREN', { log: true })
  // Güvenli depodaki anahtar; yoksa EVREN_API_KEY ortam değişkeni (CI ve testler için).
  const getKey = async () => (await context.secrets.get(SECRET))?.trim() || process.env.EVREN_API_KEY?.trim() || undefined

  async function promptForKey(): Promise<string | undefined> {
    const value = (
      await vscode.window.showInputBox({
        title: 'EVREN API anahtarı',
        prompt: 'evren.ssyz.org.tr/api-keys sayfasında "LLM Çıkarım" sınıfında bir anahtar oluşturun. Anahtar VS Code\'un güvenli deposunda saklanır.',
        password: true,
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim() ? undefined : 'Anahtar boş olamaz.'),
      })
    )?.trim()
    if (!value) return undefined
    try {
      await listModels(value)
    } catch (err) {
      void vscode.window.showErrorMessage(`Anahtar doğrulanamadı: ${serviceErrorText(err)}`)
      return undefined
    }
    await context.secrets.store(SECRET, value)
    void vscode.window.showInformationMessage('EVREN anahtarı kaydedildi. Modeller sohbetin model seçicisinde "EVREN" altında.')
    return value
  }

  const status = new QuotaStatus(getKey, log)
  const openPlayground = () => PlaygroundPanel.show(context, getKey, () => status.refreshSoon(), log)
  const provider = new EvrenChatProvider({
    getKey,
    promptForKey,
    requestFinished: () => status.refreshSoon(),
    termsRequired: () => {
      void vscode.window
        .showWarningMessage('EVREN kullanım şartları kabul edilmemiş. Playground açılınca şartları okuyup kabul edebilirsiniz.', "Playground'u aç")
        .then((a) => a && openPlayground())
    },
    log,
  })

  context.subscriptions.push(
    log,
    status,
    provider,
    vscode.lm.registerLanguageModelChatProvider('evren-playground', provider),
    vscode.commands.registerCommand('evrenPlayground.openPlayground', async () => {
      if (!(await getKey()) && !(await promptForKey())) return
      await openPlayground()
    }),
    vscode.commands.registerCommand('evrenPlayground.setApiKey', () => promptForKey()),
    vscode.commands.registerCommand('evrenPlayground.clearApiKey', async () => {
      await context.secrets.delete(SECRET)
      void vscode.window.showInformationMessage('EVREN anahtarı silindi.')
    }),
    vscode.commands.registerCommand('evrenPlayground.refreshQuota', () => status.refresh()),
    vscode.commands.registerCommand('evrenPlayground.useWithClaudeCode', () => useWithClaudeCode(getKey)),
    context.secrets.onDidChange((e) => {
      if (e.key !== SECRET) return
      provider.refresh()
      void status.refresh()
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('evrenPlayground.statusBar')) status.apply()
      if (e.affectsConfiguration('evrenPlayground.maxOutputTokens')) provider.refresh()
    }),
  )
  log.info('EVREN Playground etkin.')
}

export function deactivate(): void {}
