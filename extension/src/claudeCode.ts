import * as vscode from 'vscode'
import { existsSync } from 'node:fs'
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { serviceErrorText } from '../../src/lib/errors'
import { isChatModel } from '../../src/lib/params'
import { inputPricePerMillion, listModels } from './api'

// Seçili klasörde Claude Code'u EVREN modelleriyle çalıştırır. Ayar .claude/settings.local.json'a
// yazılır (kişisel, git'e girmez); başka klasörlerdeki Claude Code etkilenmez. Claude Code anahtarı
// apiKeyHelper ile ~/.config/evren/anahtar dosyasından okur; anahtar ayar dosyasına yazılmaz.

const KEY_FILE = join(homedir(), '.config', 'evren', 'anahtar')
const crFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })

export async function useWithClaudeCode(getKey: () => Promise<string | undefined>): Promise<void> {
  if (process.platform === 'win32') {
    void vscode.window.showWarningMessage('Bu komut şimdilik macOS ve Linux için. Windows desteği sonraki sürümde.')
    return
  }
  const folders = vscode.workspace.workspaceFolders ?? []
  const folder = folders.length > 1 ? await vscode.window.showWorkspaceFolderPick({ placeHolder: 'Claude Code hangi klasörde EVREN ile çalışsın?' }) : folders[0]
  if (!folder) {
    void vscode.window.showWarningMessage('Önce bir klasör açın; ayar o klasöre yazılır.')
    return
  }
  const key = await getKey()
  if (!key) {
    void vscode.window.showWarningMessage('Önce "EVREN: API anahtarını ayarla" komutunu çalıştırın.')
    return
  }

  let models
  try {
    models = (await listModels(key)).filter((m) => isChatModel(m) && m.id !== 'auto')
  } catch (err) {
    void vscode.window.showErrorMessage(serviceErrorText(err))
    return
  }
  const order = ['deepseek-v4.1-flash', 'qwen3.8-flash-next', 'glm-5.3']
  models.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99))
  const pick = await vscode.window.showQuickPick(
    models.map((m) => {
      const price = inputPricePerMillion(m)
      return {
        label: m.id,
        description: price === null ? undefined : `1M girdi ${crFmt.format(price)} CR`,
        detail: m.id === 'deepseek-v4.1-flash' ? 'Önerilen: 1M bağlam, düşük fiyat' : undefined,
        model: m,
      }
    }),
    { title: 'Claude Code hangi EVREN modeliyle çalışsın?', placeHolder: 'Claude Code her adımda bütün konuşmayı gönderir; girdi fiyatı belirleyicidir.' },
  )
  if (!pick) return

  if (!existsSync(KEY_FILE)) {
    const ok = await vscode.window.showWarningMessage(
      'Claude Code anahtarı bir dosyadan okur. Anahtarınız ~/.config/evren/anahtar dosyasına yalnız sizin okuyabileceğiniz izinle yazılsın mı?',
      { modal: true },
      'Yaz',
    )
    if (ok !== 'Yaz') return
    await mkdir(join(homedir(), '.config', 'evren'), { recursive: true, mode: 0o700 })
    await writeFile(KEY_FILE, key + '\n', { mode: 0o600 })
    await chmod(KEY_FILE, 0o600)
  }

  const fast = models.some((m) => m.id === 'qwen3.8-flash-next') ? 'qwen3.8-flash-next' : pick.model.id
  const env = {
    ANTHROPIC_BASE_URL: 'https://evren-llmapi.ssyz.org.tr',
    ANTHROPIC_MODEL: pick.model.id,
    ANTHROPIC_DEFAULT_OPUS_MODEL: pick.model.id,
    ANTHROPIC_DEFAULT_SONNET_MODEL: pick.model.id,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: fast,
    CLAUDE_CODE_SUBAGENT_MODEL: pick.model.id,
    // Claude Code bu modelleri tanımadığı için gerçek bağlam penceresi bildirilir; yoksa geçmişi geç özetler.
    CLAUDE_CODE_MAX_CONTEXT_TOKENS: String(pick.model.context_length ?? 131072),
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  }

  const dir = vscode.Uri.joinPath(folder.uri, '.claude')
  const file = vscode.Uri.joinPath(dir, 'settings.local.json')
  let current: Record<string, unknown> = {}
  if (existsSync(file.fsPath)) {
    try {
      current = JSON.parse(await readFile(file.fsPath, 'utf8')) as Record<string, unknown>
    } catch {
      void vscode.window.showErrorMessage('.claude/settings.local.json geçerli JSON değil; dosyayı düzeltip yeniden deneyin.')
      return
    }
  }
  const next = { ...current, apiKeyHelper: 'cat ~/.config/evren/anahtar', env: { ...(current.env as object | undefined), ...env } }
  await vscode.workspace.fs.createDirectory(dir)
  await vscode.workspace.fs.writeFile(file, Buffer.from(JSON.stringify(next, null, 2) + '\n'))

  const open = await vscode.window.showInformationMessage(
    `${folder.name} klasöründe Claude Code artık EVREN'in ${pick.model.id} modeliyle çalışır. Açık Claude Code oturumlarını yeniden başlatın. Geri almak için .claude/settings.local.json içindeki apiKeyHelper ve env satırlarını silin.`,
    'Dosyayı aç',
  )
  if (open) await vscode.window.showTextDocument(file)
}
