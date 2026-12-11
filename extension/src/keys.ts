import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** evren-claude ve "Claude Code'u EVREN ile kullan" komutunun da okuduğu anahtar dosyası. */
export const KEY_FILE = join(homedir(), '.config', 'evren', 'anahtar')

export function fileKey(): string | undefined {
  try {
    return readFileSync(KEY_FILE, 'utf8').trim() || undefined
  } catch {
    return undefined
  }
}
