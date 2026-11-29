// OCR görünümünün saf yardımcıları. Blok kategorileri modele göre değişir:
// dots-ocr "Section-header", "Text", "Table"…; deepseek-ocr-2 "sub_title", "text", "image"… (29.11.2026).

const CATEGORY_LABELS: Record<string, string> = {
  title: 'Başlık',
  'section-header': 'Başlık',
  'sub-title': 'Alt başlık',
  text: 'Metin',
  'list-item': 'Liste',
  table: 'Tablo',
  'table-caption': 'Tablo açıklaması',
  formula: 'Formül',
  equation: 'Formül',
  picture: 'Görsel',
  image: 'Görsel',
  figure: 'Görsel',
  caption: 'Açıklama',
  'image-caption': 'Görsel açıklaması',
  'page-header': 'Üst bilgi',
  'page-footer': 'Alt bilgi',
  footnote: 'Dipnot',
}

export function categoryLabel(category: string | null | undefined): string {
  if (!category) return 'Blok'
  return CATEGORY_LABELS[category.toLowerCase().replace(/_/g, '-')] ?? category
}

/** bbox [sol, üst, sağ, alt] piksel değerlerini sayfa boyutuna göre yüzde konuma çevirir. */
export function boxPercent(bbox: number[], width: number, height: number): { left: number; top: number; width: number; height: number } | null {
  if (bbox.length < 4 || !(width > 0) || !(height > 0)) return null
  const clamp = (v: number) => Math.min(100, Math.max(0, v))
  const left = clamp((bbox[0] / width) * 100)
  const top = clamp((bbox[1] / height) * 100)
  const right = clamp((bbox[2] / width) * 100)
  const bottom = clamp((bbox[3] / height) * 100)
  if (right <= left || bottom <= top) return null
  return { left, top, width: right - left, height: bottom - top }
}

export function isPdf(file: { type: string; name: string }): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

/** "tarama.final.PNG" → "tarama.final" */
export function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'dosya'
}

/** OCR'ye gönderilebilecek dosyalar. EVREN uzak URL kabul etmez; dosya olduğu gibi yüklenir. */
export const OCR_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/tiff,application/pdf,.pdf'
export const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.m4a,.webm,.ogg,.oga,.flac,.aac'
/** Tarayıcıda gereksiz büyük yüklemeleri önlemek için üst sınır (EVREN belgelerinde sınır yazmıyor). */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

export type StudioTool = 'ocr' | 'tts' | 'asr'

export interface StudioSettings {
  tool: StudioTool
  ocr: { model: string; layout: boolean }
  /** speed ve seed null ise istekte gönderilmez (model varsayılanı). */
  tts: { model: string; voice: string; speed: number | null; instructions: string; format: 'mp3' | 'wav'; seed: number | null }
  asr: { model: string; language: string; format: 'json' | 'srt'; prompt: string }
}

export function defaultStudio(): StudioSettings {
  return {
    tool: 'ocr',
    ocr: { model: 'dots-ocr', layout: true },
    tts: { model: 'voxcpm2', voice: 'ece', speed: null, instructions: '', format: 'mp3', seed: null },
    asr: { model: 'qwen3-asr-1.7b', language: '', format: 'json', prompt: '' },
  }
}

/** Kayıtlı stüdyo ayarlarını varsayılanlarla tamamlar; tanınmayan değerler varsayılana döner. */
export function normalizeStudio(raw: unknown): StudioSettings {
  const base = defaultStudio()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<StudioSettings>
  const tool: StudioTool = r.tool === 'tts' || r.tool === 'asr' ? r.tool : 'ocr'
  const tts = { ...base.tts, ...r.tts }
  const asr = { ...base.asr, ...r.asr }
  return {
    tool,
    ocr: { ...base.ocr, ...r.ocr },
    tts: { ...tts, format: tts.format === 'wav' ? 'wav' : 'mp3' },
    asr: { ...asr, format: asr.format === 'srt' ? 'srt' : 'json' },
  }
}

/** /v1/models görevine göre modeller; katalog gelmeden önce bilinen varsayılanlar. */
export function modelsForTask(models: { id: string; task?: string }[], task: string, fallback: string[]): string[] {
  const ids = models.filter((m) => m.task === task).map((m) => m.id)
  return ids.length ? ids : fallback
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    const k = e.toLowerCase()
    if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16))
    if (k.startsWith('#')) return String.fromCodePoint(Number(k.slice(1)))
    return ENTITIES[k] ?? m
  })
}

function cellText(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\|/g, '\\|')
}

/**
 * OCR modelleri tabloları HTML olarak verir (29.11.2026: dots-ocr <thead>/<tbody>'li, deepseek-ocr-2
 * düz <tr>). Arayüz model çıktısındaki HTML'i işlemez; tablolar burada Markdown tablosuna çevrilir.
 * İlk satır başlık olur; eksik hücreli satırlar boş hücreyle tamamlanır.
 */
export function htmlTablesToMarkdown(text: string): string {
  return text.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (whole, inner: string) => {
    const rows = [...inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) => [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => cellText(c[1])))
    const width = Math.max(0, ...rows.map((r) => r.length))
    if (!width) return whole
    const line = (r: string[]) => `| ${[...r, ...Array<string>(width - r.length).fill('')].join(' | ')} |`
    return `\n${[line(rows[0]), line(Array<string>(width).fill('---')), ...rows.slice(1).map(line)].join('\n')}\n`
  })
}

/** Blok listesinde başlık işaretleri (#) gösterilmez; kategori zaten yazar. */
export function blockText(text: string): string {
  return htmlTablesToMarkdown(text).replace(/^#{1,6}\s+/, '')
}
