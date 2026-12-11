import { messageText, normalizeSettings } from './params'
import type { AttachedFile, Chat, ChatMessage } from './types'

// Sohbetleri dışa aktarır ve geri yükler. JSON dışa aktarımı görselleri (data: URI) de içerir;
// Markdown okunabilir bir kopyadır, görsellerin yalnız sayısı yazılır.

const FORMAT = 'evren-playground'

export interface ExportFile {
  format: typeof FORMAT
  version: 1
  exportedAt: string
  chats: Chat[]
}

function slug(text: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u' }
  return (
    text
      .replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => map[c])
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'sohbet'
  )
}

export function exportFileName(chat: Chat | null, ext: 'md' | 'json', now = new Date()): string {
  const date = now.toISOString().slice(0, 10)
  return chat ? `${slug(chat.title)}-${date}.${ext}` : `evren-playground-sohbetler-${date}.${ext}`
}

function settingsLine(chat: Chat): string {
  const s = chat.settings
  const thinking = { default: 'varsayılan', on: 'açık', off: 'kapalı' }[s.thinking]
  const parts = [`model: ${s.model}`, `çıktı sınırı: ${s.maxTokens}`, `düşünme: ${thinking}`]
  if (s.effort) parts.push(`efor: ${s.effort}`)
  if (s.temperature !== null) parts.push(`sıcaklık: ${s.temperature}`)
  if (s.topP !== null) parts.push(`top-p: ${s.topP}`)
  return parts.join(', ')
}

function messageMarkdown(m: ChatMessage): string {
  if (m.role === 'user') {
    const imgs = m.images?.length ?? m.imageCount ?? 0
    return `## Siz\n\n${messageText(m)}${imgs ? `\n\n_[${imgs} görsel]_` : ''}`
  }
  if (m.summary) return `## Konuşma özeti\n\n_Bu noktadan önceki mesajlar modele bu özet olarak gitti._\n\n${m.content}`
  if (m.role === 'tool') return `## Araç sonucu (${m.toolName ?? m.toolCallId ?? 'araç'})\n\n\`\`\`json\n${m.content}\n\`\`\``
  const out = [`## ${m.stats?.model ?? 'Model'}`]
  if (m.reasoning) out.push(`<details><summary>Düşünme</summary>\n\n${m.reasoning}\n\n</details>`)
  if (m.content) out.push(m.content)
  for (const c of m.toolCalls ?? []) out.push(`**Araç çağrısı:** \`${c.name}\`\n\n\`\`\`json\n${c.arguments}\n\`\`\``)
  if (m.error) out.push(`> Hata: ${m.error}`)
  return out.join('\n\n')
}

export function chatToMarkdown(chat: Chat): string {
  const head = [`# ${chat.title}`, '', `_${new Date(chat.createdAt).toLocaleString('tr-TR')}; ${settingsLine(chat)}_`]
  if (chat.settings.system.trim()) head.push('', '**Sistem talimatı:**', '', `> ${chat.settings.system.replace(/\n/g, '\n> ')}`)
  const body = chat.messages.filter((m) => !m.pending).map(messageMarkdown)
  return [...head, '', ...body.flatMap((b) => [b, ''])].join('\n')
}

export function exportJson(chats: Chat[], now = new Date()): string {
  const file: ExportFile = {
    format: FORMAT,
    version: 1,
    exportedAt: now.toISOString(),
    chats: chats.map((c) => ({ ...c, messages: c.messages.filter((m) => !m.pending) })),
  }
  return JSON.stringify(file, null, 2)
}

function isMessage(m: unknown): m is ChatMessage {
  if (!m || typeof m !== 'object') return false
  const r = m as Record<string, unknown>
  return typeof r.id === 'string' && (r.role === 'user' || r.role === 'assistant' || r.role === 'tool') && typeof r.content === 'string'
}

function validFiles(files: unknown): AttachedFile[] | undefined {
  if (!Array.isArray(files)) return undefined
  const ok = files.filter((f): f is AttachedFile => typeof f?.name === 'string' && typeof f?.text === 'string')
  return ok.length ? ok : undefined
}

/** İçe aktarma dosyasını doğrular. Tek sohbet, sohbet dizisi ya da dışa aktarma dosyası kabul edilir. */
export function parseImport(text: string): Chat[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Dosya geçerli JSON değil.')
  }
  const list: unknown[] = Array.isArray(data) ? data : (data as ExportFile)?.format === FORMAT ? (data as ExportFile).chats : [data]
  const chats: Chat[] = []
  for (const raw of list) {
    const c = raw as Partial<Chat> | null
    if (!c || typeof c !== 'object' || !Array.isArray(c.messages) || !c.messages.every(isMessage)) {
      throw new Error('Dosyada EVREN Playground sohbeti bulunamadı.')
    }
    chats.push({
      id: typeof c.id === 'string' ? c.id : crypto.randomUUID(),
      title: typeof c.title === 'string' && c.title ? c.title : 'İçe aktarılan sohbet',
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
      updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
      messages: c.messages.map((m) => ({ ...m, pending: undefined, files: validFiles(m.files) })),
      settings: normalizeSettings(c.settings),
    })
  }
  return chats
}

/** Çakışan kimlikleri yeniler: aynı dosya iki kez içe aktarılırsa sohbetler üst üste binmez. */
export function withFreshIds(incoming: Chat[], existing: Chat[]): Chat[] {
  const taken = new Set(existing.map((c) => c.id))
  return incoming.map((c) => {
    if (!taken.has(c.id)) return c
    return { ...c, id: crypto.randomUUID(), messages: c.messages.map((m) => ({ ...m, id: crypto.randomUUID() })) }
  })
}

export function downloadText(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
