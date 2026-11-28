import type { Chat, Settings } from './types'

// Her şey yalnız bu tarayıcıda tutulur. Depolama kapalıysa (gizli pencere vb.) uygulama yine çalışır.
const PREFIX = 'evren-pg:'

function read<T>(store: Storage | undefined, key: string): T | null {
  try {
    const raw = store?.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(store: Storage | undefined, key: string, value: unknown): void {
  try {
    if (value === null) store?.removeItem(PREFIX + key)
    else store?.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Kota dolu ya da depolama kapalı: sessizce geç, oturum içinde çalışmaya devam.
  }
}

const local = typeof localStorage === 'undefined' ? undefined : localStorage
const session = typeof sessionStorage === 'undefined' ? undefined : sessionStorage

/** Anahtar "hatırla" seçiliyse localStorage'da, değilse yalnız bu sekmenin sessionStorage'ında durur. */
export function loadKey(): string | null {
  return read<string>(local, 'key') ?? read<string>(session, 'key')
}

export function saveKey(key: string | null, remember: boolean): void {
  write(local, 'key', remember ? key : null)
  write(session, 'key', remember ? null : key)
}

/** Görseller (data URI) depoya yazılmaz; büyük olur ve localStorage kotasını doldurur. */
export function saveChats(chats: Chat[]): void {
  const slim = chats.map((c) => ({
    ...c,
    messages: c.messages
      .filter((m) => !m.pending)
      .map((m) => (m.images?.length ? { ...m, images: undefined, content: m.content + `\n\n[${m.images.length} görsel bu tarayıcıya kaydedilmedi]` } : m)),
  }))
  write(local, 'chats', slim)
}

export function loadChats(): Chat[] {
  return read<Chat[]>(local, 'chats') ?? []
}

export function loadActiveChatId(): string | null {
  return read<string>(local, 'active')
}

export function saveActiveChatId(id: string | null): void {
  write(local, 'active', id)
}

export function loadDefaults(): Settings | null {
  return read<Settings>(local, 'defaults')
}

export function saveDefaults(settings: Settings): void {
  write(local, 'defaults', settings)
}

export function loadLearnedEffort(): Record<string, string[]> {
  return read<Record<string, string[]>>(local, 'learned-effort') ?? {}
}

export function saveLearnedEffort(value: Record<string, string[]>): void {
  write(local, 'learned-effort', value)
}

export type Theme = 'system' | 'light' | 'dark'

export function loadTheme(): Theme {
  return read<Theme>(local, 'theme') ?? 'system'
}

export function saveTheme(theme: Theme): void {
  write(local, 'theme', theme)
}
