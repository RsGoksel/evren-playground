import * as vscode from 'vscode'
import { serviceErrorText } from '../../src/lib/errors'
import { listModels } from './api'
import { KEY_FILE, fileKey } from './keys'
import { useWithClaudeCode } from './claudeCode'
import { PlaygroundPanel, STORAGE_STATE, insertIntoEditor } from './panel'
import { EvrenChatProvider } from './provider'
import { QuotaStatus } from './status'

const SECRET = 'evren.apiKey'

/** Testler ve ekran görüntüleri için iç API; kullanıcıya açık değildir. */
export interface EvrenPlaygroundApi {
  webStorage: () => Record<string, string>
  setWebStorage: (values: Record<string, string>) => Thenable<void>
  insertCode: (code: string) => Promise<boolean>
}

export function activate(context: vscode.ExtensionContext): EvrenPlaygroundApi {
  const log = vscode.window.createOutputChannel('EVREN', { log: true })
  // Sıra: VS Code'un güvenli deposu, EVREN_API_KEY ortam değişkeni, ~/.config/evren/anahtar dosyası.
  // Anahtar bir kez bulunursa bir daha sorulmaz.
  const getKey = async () => (await context.secrets.get(SECRET))?.trim() || process.env.EVREN_API_KEY?.trim() || fileKey()
  void (async () => {
    const source = (await context.secrets.get(SECRET)) ? 'VS Code güvenli deposu' : process.env.EVREN_API_KEY ? 'EVREN_API_KEY' : fileKey() ? KEY_FILE : 'yok'
    log.info(`Anahtar kaynağı: ${source}`)
  })()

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
    if (!value) {
      log.info('Anahtar girişi iptal edildi.')
      return undefined
    }
    try {
      await listModels(value)
    } catch (err) {
      log.warn(`Anahtar doğrulanamadı: ${serviceErrorText(err)}`)
      void vscode.window.showErrorMessage(`Anahtar doğrulanamadı: ${serviceErrorText(err)}`)
      return undefined
    }
    try {
      await context.secrets.store(SECRET, value)
    } catch (err) {
      log.error(`Anahtar güvenli depoya yazılamadı: ${err instanceof Error ? err.message : String(err)}`)
      void vscode.window.showErrorMessage('Anahtar VS Code\'un güvenli deposuna yazılamadı. Bu oturumda kullanılacak; ayrıntı EVREN çıktı kanalında.')
      return value
    }
    log.info('Anahtar güvenli depoya kaydedildi.')
    void vscode.window.showInformationMessage('EVREN anahtarı kaydedildi. Modeller sohbetin model seçicisinde "EVREN" altında.')
    return value
  }

  const status = new QuotaStatus(getKey, log)
  // Playground öne gelince etkin metin editörü kalmaz; "Editöre ekle" son etkin belgeyi kullanır.
  const remember = (e: vscode.TextEditor | undefined) => (e && e.document.uri.scheme !== 'output' ? { document: e.document, viewColumn: e.viewColumn } : undefined)
  let lastTarget = remember(vscode.window.activeTextEditor)
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor((e) => (lastTarget = remember(e) ?? lastTarget)))
  const editorTarget = () => lastTarget
  const openPlayground = (newTab = false) => PlaygroundPanel.show(context, getKey, () => status.refreshSoon(), log, editorTarget, newTab)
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
    vscode.commands.registerCommand('evrenPlayground.newPlayground', async () => {
      if (!(await getKey()) && !(await promptForKey())) return
      await openPlayground(true)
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
  // Testler için: Playground'un kalıcı deposu (anahtar içermez).
  return {
    webStorage: () => context.globalState.get<Record<string, string>>(STORAGE_STATE, {}),
    setWebStorage: (values) => context.globalState.update(STORAGE_STATE, values),
    insertCode: (code) => insertIntoEditor(editorTarget(), code),
  }
}

export function deactivate(): void {}
