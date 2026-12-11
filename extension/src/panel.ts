import * as vscode from 'vscode'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { EVREN_ORIGIN } from './api'

// Playground arayüzünü (media/app) bir webview'da açar. Arayüzün '/evren/v1/...' istekleri
// media/bridge.js ile buraya gelir; anahtar burada eklenir ve istek EVREN'e gider.

const DUMMY_AUTH = 'Bearer vscode-secret'
const FORWARD_REQUEST = ['content-type', 'accept', 'x-request-id', 'x-idempotency-key']
const FORWARD_RESPONSE = /^(content-type|retry-after|x-request-id|x-evren-|x-ratelimit-)/i

type Body = null | { kind: 'text'; text: string } | { kind: 'bytes'; b64: string; type: string } | { kind: 'form'; entries: ({ k: string; v: string } | { k: string; b64: string; name: string; type: string })[] }

interface FetchMessage {
  type: 'fetch'
  id: number
  path: string
  method: string
  headers: Record<string, string>
  body: Body
}

type Incoming =
  | FetchMessage
  | { type: 'abort'; id: number }
  | { type: 'save'; filename: string; b64: string }
  | { type: 'openExternal'; url: string }
  | { type: 'storage'; key: string; value: string | null }
  | { type: 'insert'; code: string; language?: string }

/** Webview deposunun kalıcı kopyası (globalState). */
export const STORAGE_STATE = 'evren.webStorage'

/** "Editöre ekle"nin hedefi: son etkin belge ve bulunduğu sütun. */
export interface EditorTarget {
  document: vscode.TextDocument
  viewColumn: vscode.ViewColumn | undefined
}

/**
 * Kodu son etkin belgede seçimin yerine (seçim yoksa imlece) koyar. Belge Playground'un arkasında
 * kalmış olsa da öne getirilir; VS Code belgenin son imlecini hatırlar. Açık belge yoksa yeni bir belge açılır.
 */
export async function insertIntoEditor(target: EditorTarget | undefined, code: string, language?: string): Promise<boolean> {
  if (!target || target.document.isClosed) {
    const doc = await vscode.workspace.openTextDocument({ content: code, language: language || undefined })
    await vscode.window.showTextDocument(doc, vscode.ViewColumn.One)
    return true
  }
  const editor = await vscode.window.showTextDocument(target.document, target.viewColumn)
  const ok = await editor.edit((b) => editor.selections.forEach((s) => b.replace(s, code)))
  if (!ok) void vscode.window.showWarningMessage('Kod eklenemedi; dosya salt okunur olabilir.')
  return ok
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function toBody(b: Body): BodyInit | undefined {
  if (!b) return undefined
  if (b.kind === 'text') return b.text
  if (b.kind === 'bytes') return new Blob([Buffer.from(b.b64, 'base64')], { type: b.type })
  const form = new FormData()
  for (const e of b.entries) {
    if ('v' in e) form.append(e.k, e.v)
    else form.append(e.k, new Blob([Buffer.from(e.b64, 'base64')], { type: e.type }), e.name)
  }
  return form
}

export class PlaygroundPanel implements vscode.Disposable {
  private static current: PlaygroundPanel | undefined
  private readonly inflight = new Map<number, AbortController>()
  private readonly disposables: vscode.Disposable[] = []

  static async show(
    context: vscode.ExtensionContext,
    getKey: () => Promise<string | undefined>,
    requestFinished: () => void,
    log: vscode.LogOutputChannel,
    lastEditor: () => EditorTarget | undefined,
  ): Promise<void> {
    if (PlaygroundPanel.current) {
      PlaygroundPanel.current.panel.reveal()
      return
    }
    const appRoot = vscode.Uri.joinPath(context.extensionUri, 'media', 'app')
    const panel = vscode.window.createWebviewPanel('evrenPlayground', 'EVREN Playground', vscode.ViewColumn.Active, {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
    })
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'media', 'icon.png')
    PlaygroundPanel.current = new PlaygroundPanel(panel, getKey, requestFinished, log, context.globalState, lastEditor)
    panel.webview.html = await PlaygroundPanel.html(panel.webview, context.extensionUri, appRoot, Boolean(await getKey()), context.globalState.get<Record<string, string>>(STORAGE_STATE, {}))
  }

  private static async html(webview: vscode.Webview, extensionUri: vscode.Uri, appRoot: vscode.Uri, hasKey: boolean, storage: Record<string, string>): Promise<string> {
    const index = await readFile(vscode.Uri.joinPath(appRoot, 'index.html').fsPath, 'utf8')
    const src = webview.cspSource
    const csp = [
      "default-src 'none'",
      `script-src ${src}`,
      `style-src ${src} 'unsafe-inline'`,
      `img-src ${src} data: blob:`,
      `media-src ${src} blob:`,
      `font-src ${src} data:`,
      `connect-src ${src} blob:`,
    ].join('; ')
    const bridge = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'bridge.js'))
    const head = [
      `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
      `<base href="${webview.asWebviewUri(appRoot)}/">`,
      `<script src="${bridge}" data-has-key="${hasKey ? 1 : 0}" data-storage="${escapeAttr(JSON.stringify(storage))}"></script>`,
    ].join('\n    ')
    return index.replace(/\s+crossorigin(="[^"]*")?/g, '').replace('<head>', `<head>\n    ${head}`)
  }

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    private readonly getKey: () => Promise<string | undefined>,
    private readonly requestFinished: () => void,
    private readonly log: vscode.LogOutputChannel,
    private readonly state: vscode.Memento,
    private readonly lastEditor: () => EditorTarget | undefined,
  ) {
    this.disposables.push(
      panel.onDidDispose(() => this.dispose()),
      panel.webview.onDidReceiveMessage((m: Incoming) => void this.onMessage(m)),
    )
  }

  private post(message: unknown): void {
    void this.panel.webview.postMessage(message)
  }

  private async onMessage(m: Incoming): Promise<void> {
    if (m.type === 'storage') {
      // Anahtar kalıcı depoya hiçbir yoldan yazılmaz; webview'dan ne gelirse gelsin.
      if (typeof m.key !== 'string' || !m.key.startsWith('evren-pg:') || m.key === 'evren-pg:key') return
      const next = { ...this.state.get<Record<string, string>>(STORAGE_STATE, {}) }
      if (m.value === null) delete next[m.key]
      else next[m.key] = m.value
      await this.state.update(STORAGE_STATE, next)
    } else if (m.type === 'insert') await insertIntoEditor(this.lastEditor(), m.code, m.language)
    else if (m.type === 'abort') this.inflight.get(m.id)?.abort()
    else if (m.type === 'fetch') await this.forward(m)
    else if (m.type === 'openExternal' && /^https?:\/\//.test(m.url)) void vscode.env.openExternal(vscode.Uri.parse(m.url))
    else if (m.type === 'save') {
      const target = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.joinPath(vscode.workspace.workspaceFolders?.[0]?.uri ?? vscode.Uri.file(homedir()), m.filename) })
      if (target) await vscode.workspace.fs.writeFile(target, Buffer.from(m.b64, 'base64'))
    }
  }

  private async forward(m: FetchMessage): Promise<void> {
    if (!m.path.startsWith('/evren/v1/')) {
      this.post({ type: 'error', id: m.id, message: 'Bu adres iletilmez.' })
      return
    }
    const headers: Record<string, string> = {}
    for (const name of FORWARD_REQUEST) if (m.headers[name]) headers[name] = m.headers[name]
    const auth = m.headers.authorization
    const key = auth === DUMMY_AUTH || !auth ? await this.getKey() : undefined
    headers.authorization = key ? `Bearer ${key}` : (auth ?? '')
    const controller = new AbortController()
    this.inflight.set(m.id, controller)
    const counts = /\/(chat\/completions|ocr|audio\/|messages|responses)/.test(m.path)
    try {
      const res = await fetch(EVREN_ORIGIN + m.path.replace(/^\/evren/, ''), { method: m.method, headers, body: toBody(m.body), signal: controller.signal })
      const out: Record<string, string> = {}
      res.headers.forEach((v, k) => FORWARD_RESPONSE.test(k) && (out[k] = v))
      this.post({ type: 'head', id: m.id, status: res.status, headers: out })
      this.log.info(`Playground: ${m.method} ${m.path.replace(/^\/evren/, '').split('?')[0]} ${res.status}`)
      if (res.body) {
        for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
          this.post({ type: 'chunk', id: m.id, b64: Buffer.from(chunk).toString('base64') })
        }
      }
      this.post({ type: 'end', id: m.id })
    } catch (err) {
      if (!controller.signal.aborted) this.post({ type: 'error', id: m.id, message: err instanceof Error ? err.message : String(err) })
    } finally {
      this.inflight.delete(m.id)
      if (counts) this.requestFinished()
    }
  }

  dispose(): void {
    PlaygroundPanel.current = undefined
    for (const c of this.inflight.values()) c.abort()
    this.inflight.clear()
    for (const d of this.disposables) d.dispose()
  }
}
