import * as vscode from 'vscode'
import { serviceErrorText } from '../../src/lib/errors'
import { EvrenError } from '../../src/lib/evren'
import { fmtTokens } from '../../src/lib/format'
import { THINKING_MIN_TOKENS, effortOptions, estimateTokens, isChatModel, maxOutputFor } from '../../src/lib/params'
import type { EvrenModel, ToolCall } from '../../src/lib/types'
import { chatStream, inputPricePerMillion, listModels } from './api'
import { parseToolInput, toApiMessages, type Part, type SimpleMessage } from './messages'

export interface ProviderHost {
  getKey(): Promise<string | undefined>
  promptForKey(): Promise<string | undefined>
  /** Bir istek bittiğinde (başarılı ya da değil): kota göstergesi yenilensin. */
  requestFinished(): void
  /** Kullanım şartları kabul edilmemiş: Playground'daki şart penceresi açılsın. */
  termsRequired(): void
  log: vscode.LogOutputChannel
}

const crFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })

function toPart(part: unknown): Part | null {
  if (part instanceof vscode.LanguageModelTextPart) return { kind: 'text', text: part.value }
  if (part instanceof vscode.LanguageModelToolCallPart) return { kind: 'toolCall', id: part.callId, name: part.name, input: part.input }
  if (part instanceof vscode.LanguageModelToolResultPart) {
    const text = part.content.map((c) => (c instanceof vscode.LanguageModelTextPart ? c.value : JSON.stringify(c))).join('')
    return { kind: 'toolResult', callId: part.callId, text }
  }
  // Görsel parçası 1.104 türlerinde yok ama çalışma anında { mimeType, data } olarak gelir.
  const p = part as { mimeType?: unknown; data?: unknown }
  if (typeof p?.mimeType === 'string' && p.mimeType.startsWith('image/') && p.data instanceof Uint8Array) {
    return { kind: 'image', mimeType: p.mimeType, data: p.data }
  }
  return null
}

function toSimple(messages: readonly vscode.LanguageModelChatRequestMessage[]): SimpleMessage[] {
  return messages.map((m) => ({
    // 3: önerilen API'deki System rolü
    role: m.role === vscode.LanguageModelChatMessageRole.Assistant ? 'assistant' : (m.role as number) === 3 ? 'system' : 'user',
    parts: m.content.map(toPart).filter((p): p is Part => p !== null),
  }))
}

/** EVREN sohbet modellerini VS Code sohbetine ve ajan moduna sunar. */
export class EvrenChatProvider implements vscode.LanguageModelChatProvider, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>()
  readonly onDidChangeLanguageModelChatInformation = this.changed.event
  private models: EvrenModel[] = []

  constructor(private readonly host: ProviderHost) {}

  /** Anahtar ya da ayar değişince model listesi yeniden istenir. */
  refresh(): void {
    this.models = []
    this.changed.fire()
  }

  dispose(): void {
    this.changed.dispose()
  }

  private maxOutput(model: EvrenModel): number {
    const setting = vscode.workspace.getConfiguration('evrenPlayground').get<number>('maxOutputTokens', 16384)
    return Math.max(256, Math.min(maxOutputFor(model), setting))
  }

  async provideLanguageModelChatInformation(options: vscode.PrepareLanguageModelChatModelOptions): Promise<vscode.LanguageModelChatInformation[]> {
    let key = await this.host.getKey()
    if (!key && !options.silent) key = await this.host.promptForKey()
    if (!key) return []
    try {
      this.models = (await listModels(key)).filter(isChatModel)
    } catch (err) {
      this.host.log.warn(`Model listesi alınamadı: ${serviceErrorText(err)}`)
      return []
    }
    return this.models.map((m) => {
      const out = this.maxOutput(m)
      const window = m.context_length ?? 32768
      const price = inputPricePerMillion(m)
      const caps = m.capabilities ?? {}
      return {
        id: m.id,
        name: m.id,
        family: m.id.split(/[-.]/)[0],
        version: '1',
        maxInputTokens: Math.max(1024, window - out),
        maxOutputTokens: out,
        detail: price === null ? 'EVREN' : `EVREN, 1M girdi ${crFmt.format(price)} CR`,
        tooltip: [
          `Bağlam ${fmtTokens(window, true)} token, çıktı en çok ${fmtTokens(out)} token.`,
          caps.vision ? 'Görsel alır.' : 'Görsel almaz.',
          caps.tools ? 'Araç çağırabilir.' : 'Araç çağıramaz.',
        ].join(' '),
        capabilities: { toolCalling: Boolean(caps.tools), imageInput: Boolean(caps.vision) },
      }
    })
  }

  async provideLanguageModelChatResponse(
    info: vscode.LanguageModelChatInformation,
    messages: readonly vscode.LanguageModelChatRequestMessage[],
    options: vscode.ProvideLanguageModelChatResponseOptions,
    progress: vscode.Progress<vscode.LanguageModelResponsePart>,
    token: vscode.CancellationToken,
  ): Promise<void> {
    const key = await this.host.getKey()
    if (!key) throw new Error('EVREN API anahtarı ayarlı değil. "EVREN: API anahtarını ayarla" komutunu çalıştırın.')
    let model = this.models.find((m) => m.id === info.id)
    if (!model) {
      this.models = (await listModels(key)).filter(isChatModel)
      model = this.models.find((m) => m.id === info.id)
    }
    if (!model) throw new Error(`${info.id} artık EVREN'de yok. Model seçicide başka bir model seçin.`)

    const caps = model.capabilities ?? {}
    const cfg = vscode.workspace.getConfiguration('evrenPlayground')
    const body: Record<string, unknown> = {
      model: model.id,
      messages: toApiMessages(toSimple(messages), Boolean(caps.vision)),
      stream: true,
      stream_options: { include_usage: true },
      max_tokens: this.maxOutput(model),
    }
    if (options.tools?.length && caps.tools) {
      body.tools = options.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.inputSchema ?? { type: 'object', properties: {} } },
      }))
      if (options.toolMode === vscode.LanguageModelChatToolMode.Required) body.tool_choice = 'required'
    }
    if (caps.thinking) {
      const thinking = cfg.get<string>('thinking', 'default')
      if (thinking === 'off') body.thinking = false
      else {
        if (thinking === 'on') body.thinking = true
        const effort = cfg.get<string>('reasoningEffort', '')
        if (effort && effortOptions(model).includes(effort)) body.reasoning_effort = effort
        // Düşünme ve yanıt aynı bütçeyi paylaşır; küçük bütçede yanıt boş kalır.
        if ((body.max_tokens as number) < THINKING_MIN_TOKENS) body.max_tokens = THINKING_MIN_TOKENS
      }
    }

    const controller = new AbortController()
    const cancel = token.onCancellationRequested(() => controller.abort())
    let calls: ToolCall[] = []
    try {
      await chatStream(
        key,
        body,
        {
          onContent: (text) => progress.report(new vscode.LanguageModelTextPart(text)),
          onReasoning: () => {},
          onToolCalls: (c) => {
            calls = c
          },
        },
        controller.signal,
      )
      // Araç çağrıları argümanlar tamamlanınca bildirilir.
      for (const c of calls) progress.report(new vscode.LanguageModelToolCallPart(c.id, c.name, parseToolInput(c.arguments)))
    } catch (err) {
      if (token.isCancellationRequested) throw new vscode.CancellationError()
      if (err instanceof EvrenError && err.termsRequired) this.host.termsRequired()
      this.host.log.error(`${model.id}: ${err instanceof Error ? err.message : String(err)}`)
      throw new Error(serviceErrorText(err))
    } finally {
      cancel.dispose()
      this.host.requestFinished()
    }
  }

  async provideTokenCount(_model: vscode.LanguageModelChatInformation, text: string | vscode.LanguageModelChatRequestMessage): Promise<number> {
    if (typeof text === 'string') return estimateTokens(text)
    return text.content.reduce<number>((sum, p) => {
      if (p instanceof vscode.LanguageModelTextPart) return sum + estimateTokens(p.value)
      if (p instanceof vscode.LanguageModelToolResultPart || p instanceof vscode.LanguageModelToolCallPart) return sum + estimateTokens(JSON.stringify(p))
      return sum + 800 // görsel: kaba üst tahmin
    }, 0)
  }
}
