import { columnsFrom, type CompareColumn } from './compare'
import { normalizeSettings } from './params'
import { normalizeStudio, type StudioSettings } from './studio'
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

/** Görseller (data URI) localStorage'a yazılmaz; IndexedDB'de tutulur, burada yalnız sayıları kalır. */
export function saveChats(chats: Chat[]): void {
  const slim = chats.map((c) => ({
    ...c,
    messages: c.messages
      .filter((m) => !m.pending)
      .map((m) => (m.images?.length ? { ...m, images: undefined, imageCount: m.images.length } : m)),
  }))
  write(local, 'chats', slim)
}

export function loadChats(): Chat[] {
  return (read<Chat[]>(local, 'chats') ?? []).map((c) => ({ ...c, settings: normalizeSettings(c.settings) }))
}

export function loadActiveChatId(): string | null {
  return read<string>(local, 'active')
}

export function saveActiveChatId(id: string | null): void {
  write(local, 'active', id)
}

export function loadDefaults(): Settings | null {
  const raw = read<Settings>(local, 'defaults')
  return raw ? normalizeSettings(raw) : null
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

/** Karşılaştırma sütunlarının modelleri (sonuçlar saklanmaz). */
export function loadCompareColumns(): CompareColumn[] {
  return columnsFrom(read<string[]>(local, 'compare-models'), () => crypto.randomUUID())
}

export function saveCompareColumns(columns: CompareColumn[]): void {
  write(local, 'compare-models', columns.map((c) => c.model))
}

export function loadCompareSettings(): Settings | null {
  const raw = read<Settings>(local, 'compare-settings')
  return raw ? normalizeSettings(raw) : null
}

export function saveCompareSettings(settings: Settings): void {
  write(local, 'compare-settings', settings)
}

export function loadStudio(): StudioSettings {
  return normalizeStudio(read<unknown>(local, 'studio'))
}

export function saveStudio(settings: StudioSettings): void {
  write(local, 'studio', settings)
}

/** Ön istem: bütün sohbetlerde sistem talimatından önce modele gider. */
export function loadPrePrompt(): string {
  return read<string>(local, 'preprompt') ?? ''
}

export function savePrePrompt(text: string): void {
  write(local, 'preprompt', text.trim() ? text : null)
}

export function loadSidebarCollapsed(): boolean {
  return read<boolean>(local, 'sidebar-collapsed') ?? false
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  write(local, 'sidebar-collapsed', collapsed)
}
