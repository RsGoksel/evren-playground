import { EvrenError } from './evren'

/**
 * EVREN hatalarının kullanıcıya gösterilen metni: ne oldu ve ne yapılmalı.
 * Yan etkileri (şart penceresi, efor öğrenme) çağıran taraf yönetir.
 */
export function serviceErrorText(err: unknown): string {
  if (!(err instanceof EvrenError)) return "EVREN'e ulaşılamadı. İnternet bağlantınızı ve yerel sunucunun çalıştığını kontrol edin."
  if (err.termsRequired) return 'EVREN kullanım şartları kabul edilmeden yanıt vermiyor. Açılan pencereden kabul edip yeniden deneyin.'
  if (err.status === 401) return 'Anahtar reddedildi. Sağ üstteki anahtar düğmesiyle yeni bir anahtar girin.'
  if (err.status === 400) return `İstek reddedildi: ${err.message}`
  if (err.status === 413) return 'Dosya EVREN için çok büyük. Daha küçük bir dosya deneyin.'
  if (err.status === 429) return `Kota ya da hız sınırına ulaşıldı: ${err.message}`
  if (err.status === 503) {
    // Kapasite hatasının metni zaten "birazdan tekrar deneyin" diyor; tekrar eklenmez.
    return err.code === 'model_capacity_exhausted'
      ? 'Model şu an dolu; EVREN isteği kabul etmedi. Birkaç saniye sonra yeniden deneyin.'
      : `EVREN geçici olarak yanıt veremiyor: ${err.message}`
  }
  return `${err.message} (HTTP ${err.status}${err.requestId ? `, istek kimliği ${err.requestId}` : ''})`
}
