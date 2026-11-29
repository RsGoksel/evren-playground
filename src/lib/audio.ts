// Ses yardımcıları: dalga formu tepe değerleri, süre biçimi ve tarayıcı kayıt biçimi.

/** Örnekleri n parçaya böler ve her parçanın RMS değerini en büyüğe göre 0–1 aralığında verir. */
export function computePeaks(samples: Float32Array, n: number): number[] {
  if (!samples.length || n <= 0) return []
  const size = samples.length / n
  const peaks: number[] = []
  let max = 0
  for (let i = 0; i < n; i++) {
    const start = Math.floor(i * size)
    const end = Math.min(samples.length, Math.max(start + 1, Math.floor((i + 1) * size)))
    let sum = 0
    for (let j = start; j < end; j++) sum += samples[j] * samples[j]
    const rms = Math.sqrt(sum / (end - start))
    peaks.push(rms)
    if (rms > max) max = rms
  }
  return max > 0 ? peaks.map((p) => p / max) : peaks
}

/** Kısa zaman örneğinin RMS seviyesi (mikrofon göstergesi için). */
export function rmsLevel(samples: Float32Array): number {
  let sum = 0
  for (const s of samples) sum += s * s
  return samples.length ? Math.sqrt(sum / samples.length) : 0
}

/** 7 → "0:07", 65 → "1:05", 3723 → "1:02:03". */
export function fmtDuration(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** MediaRecorder için desteklenen ilk biçim; Chromium webm/opus, Safari mp4 üretir. */
export function recorderFormat(isSupported: (type: string) => boolean): { mimeType: string | undefined; ext: string } {
  const candidates: [string, string][] = [
    ['audio/webm;codecs=opus', 'webm'],
    ['audio/webm', 'webm'],
    ['audio/mp4', 'm4a'],
    ['audio/ogg;codecs=opus', 'ogg'],
  ]
  for (const [type, ext] of candidates) if (isSupported(type)) return { mimeType: type, ext }
  return { mimeType: undefined, ext: 'webm' }
}

/**
 * Ses dosyasını çözüp dalga formu ve gerçek süreyi verir. MediaRecorder kayıtlarında
 * <audio> süresi çoğu zaman Infinity gelir; çözülen veri doğru süreyi verir.
 */
export async function decodeAudio(blob: Blob, bars: number): Promise<{ peaks: number[]; duration: number }> {
  const buffer = await blob.arrayBuffer()
  const ctx = new OfflineAudioContext(1, 1, 48000)
  const audio = await ctx.decodeAudioData(buffer)
  return { peaks: computePeaks(audio.getChannelData(0), bars), duration: audio.duration }
}
