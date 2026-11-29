import bash from 'highlight.js/lib/languages/bash'
import c from 'highlight.js/lib/languages/c'
import cpp from 'highlight.js/lib/languages/cpp'
import csharp from 'highlight.js/lib/languages/csharp'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import go from 'highlight.js/lib/languages/go'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import kotlin from 'highlight.js/lib/languages/kotlin'
import markdown from 'highlight.js/lib/languages/markdown'
import php from 'highlight.js/lib/languages/php'
import python from 'highlight.js/lib/languages/python'
import rust from 'highlight.js/lib/languages/rust'
import sql from 'highlight.js/lib/languages/sql'
import swift from 'highlight.js/lib/languages/swift'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'
import { createLowlight } from 'lowlight'
import type { Root } from 'hast'

// Yalnız sık kullanılan diller yüklenir: highlight.js'in 190 dilinin tamamı ya da
// "common" kümesi paketi gereksiz büyütüyordu.
const lowlight = createLowlight({
  bash,
  c,
  cpp,
  csharp,
  css,
  diff,
  dockerfile,
  go,
  java,
  javascript,
  json,
  kotlin,
  markdown,
  php,
  python,
  rust,
  sql,
  swift,
  typescript,
  xml,
  yaml,
})

lowlight.registerAlias({
  bash: ['sh', 'shell', 'zsh', 'console'],
  cpp: ['c++', 'hpp', 'cc'],
  csharp: ['cs', 'c#'],
  javascript: ['js', 'jsx', 'mjs', 'cjs'],
  markdown: ['md'],
  python: ['py', 'python3'],
  typescript: ['ts', 'tsx'],
  xml: ['html', 'svg', 'vue'],
  yaml: ['yml'],
})

/**
 * Dil belirtilmemiş bloklarda otomatik tanıma bu küme içinde yapılır (hız için).
 * Eşit puanda listede önce gelen kazanır: belirgin diller önde, her şeye benzeyen bash en sonda.
 */
const DETECT_SUBSET = ['sql', 'json', 'python', 'typescript', 'javascript', 'cpp', 'java', 'go', 'rust', 'xml', 'css', 'yaml', 'bash']

export interface Highlighted {
  tree: Root | null
  language: string | null
}

export function highlight(code: string, language: string | null): Highlighted {
  try {
    if (language && lowlight.registered(language)) {
      return { tree: lowlight.highlight(language, code), language }
    }
    if (!language && code.length < 20_000) {
      const tree = lowlight.highlightAuto(code, { subset: DETECT_SUBSET })
      const detected = (tree.data as { language?: string } | undefined)?.language ?? null
      return { tree: detected ? tree : null, language: detected }
    }
  } catch {
    // Renklendirme hatası yanıtı göstermeyi engellemesin.
  }
  return { tree: null, language }
}
