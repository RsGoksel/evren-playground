import { maxOutputFor } from './params'
import type { ChatMessage, EvrenModel, Settings } from './types'

/** Sıkıştırma sırasında modele giden talimat. focus: kullanıcının "/sıkıştır <odak>" ile verdiği ek istek. */
export function compactInstruction(focus = ''): string {
  return [
    'Bu konuşmayı, kaldığımız yerden devam edebilmem için özetle. Özet, önceki mesajların yerine geçecek.',
    'Koru: amacım ve verdiğim bilgiler, alınan kararlar, kesinleşen sonuçlar, adlar ve sayılar, kod parçalarının son hâli (kod bloğu olarak), açık kalan sorular ve sıradaki adım.',
    'Selamlaşma ve tekrarları at. Başlık kullanma; madde işaretleriyle yaz. Konuşmanın dilini kullan.',
    focus.trim() ? `Özellikle şuna odaklan: ${focus.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Özetleme isteği kısa ve ucuz olsun: düşünme kapalı, araç ve biçim zorlaması yok. Ön istem ve sistem talimatı
 * gönderilmez; ikisi sonraki her istekte zaten gidiyor, model onları özete kopyalamasın.
 */
export function compactSettings(settings: Settings, model: EvrenModel | undefined): Settings {
  return { ...settings, system: '', thinking: 'off', effort: null, toolsEnabled: false, outputFormat: 'text', maxTokens: Math.min(4096, maxOutputFor(model)) }
}

/** İsteğe giden (sıkıştırılmamış, tamamlanmış) mesajlar; önceki özet de bunlara dahildir. */
export function liveMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.filter((m) => !m.compacted && !m.pending && !m.error)
}

/** Sıkıştırılacak bir şey var mı: özetin kendisi dışında en az iki mesaj. */
export function canCompact(messages: ChatMessage[]): boolean {
  return liveMessages(messages).filter((m) => !m.summary).length >= 2
}

/** Özet mesajından önceki her şeyi (önceki özet dahil) sıkıştırılmış işaretler. */
export function applyCompaction(messages: ChatMessage[], summaryId: string): ChatMessage[] {
  const k = messages.findIndex((m) => m.id === summaryId)
  if (k < 0) return messages
  return messages.map((m, i) => (i < k && !m.compacted ? { ...m, compacted: true } : m))
}

/**
 * Son sıkıştırmayı geri alır: özet silinir, o sıkıştırmanın kapattığı mesajlar (bir önceki özetten
 * başlayarak) yeniden isteğe girer. Daha eski sıkıştırmalar olduğu gibi kalır.
 */
export function undoCompaction(messages: ChatMessage[], summaryId: string): ChatMessage[] {
  const k = messages.findIndex((m) => m.id === summaryId)
  if (k < 0) return messages
  let start = 0
  for (let i = k - 1; i >= 0; i--) {
    if (messages[i].summary) {
      start = i
      break
    }
  }
  return messages.flatMap((m, i) => (i === k ? [] : i >= start && i < k && m.compacted ? [{ ...m, compacted: undefined }] : [m]))
}

/** Bir özetin kapattığı mesaj sayısı (bir önceki özetten bu özete kadar). */
export function compactedCount(messages: ChatMessage[], summaryId: string): number {
  const k = messages.findIndex((m) => m.id === summaryId)
  let n = 0
  for (let i = k - 1; i >= 0 && !messages[i].summary; i--) n++
  return n
}
