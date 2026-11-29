import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { decodeAudio, fmtDuration } from '../lib/audio'
import { Icon } from './Icon'

const BARS = 72
const PLACEHOLDER = Array.from({ length: BARS }, () => 0.12)

/** Aynı anda tek ses çalsın: yeni oynatma bir öncekini duraklatır. */
let playingNow: HTMLAudioElement | null = null

/**
 * Dalga formlu küçük oynatıcı. Dalga formu bir kaydırıcıdır: tıklayıp sürükleyerek ya da
 * ok tuşlarıyla (Shift ile 5 sn) konum seçilir. Çalınan kısım koyu, kalan kısım gri.
 */
export function AudioPlayer({ src, blob, label }: { src: string; blob: Blob; label: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    let cancelled = false
    decodeAudio(blob, BARS)
      .then((r) => {
        if (cancelled) return
        setPeaks(r.peaks)
        if (Number.isFinite(r.duration) && r.duration > 0) setDuration(r.duration)
      })
      .catch(() => !cancelled && setPeaks(null))
    return () => {
      cancelled = true
    }
  }, [blob])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      setTime(audio.current?.currentTime ?? 0)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  useEffect(
    () => () => {
      if (playingNow === audio.current) playingNow = null
    },
    [],
  )

  const toggle = () => {
    const a = audio.current
    if (!a) return
    if (a.paused) void a.play()
    else a.pause()
  }
  const seek = (t: number) => {
    const a = audio.current
    if (!a || !duration) return
    a.currentTime = Math.min(duration, Math.max(0, t))
    setTime(a.currentTime)
  }
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    seek(((e.clientX - r.left) / r.width) * duration)
  }
  const progress = duration ? time / duration : 0
  const bars = peaks ?? PLACEHOLDER

  return (
    <div className="player">
      <button type="button" className="player__toggle" aria-label={playing ? `${label}: duraklat` : `${label}: oynat`} onClick={toggle}>
        <Icon name={playing ? 'pause' : 'play'} size={15} />
      </button>
      <div
        className="wave"
        role="slider"
        tabIndex={0}
        aria-label={`${label}: konum`}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={`${fmtDuration(time)}, toplam ${fmtDuration(duration)}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          fromPointer(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e)
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 5 : 1
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') seek(time + step)
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') seek(time - step)
          else if (e.key === 'Home') seek(0)
          else if (e.key === 'End') seek(duration)
          else if (e.key === ' ' || e.key === 'Enter') toggle()
          else return
          e.preventDefault()
        }}
      >
        {bars.map((p, i) => (
          <span key={i} className="wave__bar" data-played={(i + 0.5) / bars.length <= progress} style={{ height: `${Math.max(10, p * 100)}%` }} />
        ))}
      </div>
      <span className="player__time num">
        {fmtDuration(time)} / {fmtDuration(duration)}
      </span>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={(e) => {
          if (playingNow && playingNow !== e.currentTarget) playingNow.pause()
          playingNow = e.currentTarget
          setPlaying(true)
        }}
        onPause={() => setPlaying(false)}
        onEnded={(e) => {
          setPlaying(false)
          e.currentTarget.currentTime = 0
          setTime(0)
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          // MediaRecorder kayıtlarında süre Infinity gelebilir; çözülen süre önceliklidir.
          if (Number.isFinite(d) && d > 0) setDuration((cur) => cur || d)
        }}
      />
    </div>
  )
}

/** Kayıt sırasında canlı mikrofon seviyesi (en yeni sağda). */
export function LevelBars({ levels, slots = 48 }: { levels: number[]; slots?: number }) {
  const padded = [...Array.from({ length: Math.max(0, slots - levels.length) }, () => 0), ...levels.slice(-slots)]
  return (
    <div className="wave wave--live" aria-hidden="true">
      {padded.map((l, i) => (
        <span key={i} className="wave__bar" data-played="true" style={{ height: `${Math.max(8, Math.min(1, l) * 100)}%` }} />
      ))}
    </div>
  )
}
