import { describe, expect, it } from 'vitest'
import { computePeaks, fmtDuration, recorderFormat, rmsLevel } from './audio'

describe('computePeaks', () => {
  it('parçaların RMS değerini en büyüğe göre ölçekler', () => {
    const samples = new Float32Array([0.5, -0.5, 0.5, -0.5, 0.1, -0.1, 0, 0])
    const peaks = computePeaks(samples, 4)
    expect(peaks).toHaveLength(4)
    expect(peaks[0]).toBeCloseTo(1)
    expect(peaks[2]).toBeCloseTo(0.2)
    expect(peaks[3]).toBe(0)
  })
  it('boş girdide boş döner, sessizlikte sıfırlar', () => {
    expect(computePeaks(new Float32Array(), 10)).toEqual([])
    expect(computePeaks(new Float32Array(6), 3)).toEqual([0, 0, 0])
  })
  it('örnekten fazla çubuk istenirse her çubuk en az bir örnek okur', () => {
    expect(computePeaks(new Float32Array([1, 0.5]), 4)).toHaveLength(4)
  })
})

describe('rmsLevel ve fmtDuration', () => {
  it('RMS hesaplar', () => {
    expect(rmsLevel(new Float32Array([1, -1, 1, -1]))).toBeCloseTo(1)
    expect(rmsLevel(new Float32Array())).toBe(0)
  })
  it('süreyi dakika:saniye yazar', () => {
    expect(fmtDuration(7.9)).toBe('0:07')
    expect(fmtDuration(65)).toBe('1:05')
    expect(fmtDuration(3723)).toBe('1:02:03')
    expect(fmtDuration(Infinity)).toBe('0:00')
  })
})

describe('recorderFormat', () => {
  it('desteklenen ilk biçimi seçer', () => {
    expect(recorderFormat((t) => t.startsWith('audio/webm'))).toEqual({ mimeType: 'audio/webm;codecs=opus', ext: 'webm' })
    expect(recorderFormat((t) => t === 'audio/mp4')).toEqual({ mimeType: 'audio/mp4', ext: 'm4a' })
    expect(recorderFormat(() => false)).toEqual({ mimeType: undefined, ext: 'webm' })
  })
})
