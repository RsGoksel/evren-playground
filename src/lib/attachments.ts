import type { AttachedFile } from './types'

/** Metin olarak eklenebilen dosya uzantıları (MIME türü boş ya da genel gelenler için). */
export const TEXT_EXTENSIONS = [
  'txt', 'md', 'markdown', 'rst', 'csv', 'tsv', 'json', 'jsonl', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'env', 'log', 'xml', 'html', 'htm', 'css', 'scss',
  'py', 'ipynb', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'java', 'kt', 'go', 'rs', 'rb', 'php', 'swift', 'c', 'h', 'cc', 'cpp', 'hpp', 'cs', 'm', 'r', 'jl', 'lua',
  'pl', 'sh', 'bash', 'zsh', 'ps1', 'bat', 'sql', 'tex', 'bib', 'vue', 'svelte', 'dockerfile', 'gitignore',
]

/** Tek dosya en çok 200 KB: localStorage'a da yazıldığı için büyük dosyalar geçmişi doldurur. */
export const MAX_TEXT_BYTES = 200 * 1024
export const MAX_FILES = 10

export function isTextFile(name: string, type: string): boolean {
  if (type.startsWith('text/') || type === 'application/json' || type === 'application/xml') return true
  const lower = name.toLowerCase()
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.') + 1) : lower
  return TEXT_EXTENSIONS.includes(ext)
}

/** Dosya seçicinin accept değeri: görseller ve metin dosyaları. */
export const ACCEPT = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'text/*', ...TEXT_EXTENSIONS.map((e) => `.${e}`)].join(',')

export async function readTextFile(file: File): Promise<AttachedFile> {
  if (file.size > MAX_TEXT_BYTES) throw new Error(`${file.name} çok büyük (en çok 200 KB).`)
  const text = await file.text()
  if (text.includes('\u0000')) throw new Error(`${file.name} metin dosyası değil.`)
  return { name: file.name, text }
}
