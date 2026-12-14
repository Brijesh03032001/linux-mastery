import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'

export interface Timeline {
  index: number
  count: number
  playing: boolean
  speed: number
  atEnd: boolean
  play(): void
  pause(): void
  toggle(): void
  next(): void
  prev(): void
  seek(i: number): void
  reset(): void
  setSpeed(s: number): void
}

/**
 * Step-through timeline with play / pause / scrub. Steps are indices 0..count-1.
 * Never auto-plays; with reduced motion, playback still steps but callers should render
 * each step without transitions.
 */
export function useTimeline(count: number, { intervalMs = 900, loop = false } = {}): Timeline {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const max = Math.max(0, count - 1)

  useEffect(() => {
    setIndex((i) => Math.min(i, max))
  }, [max])

  useEffect(() => {
    if (!playing) return
    timer.current = setInterval(() => {
      setIndex((i) => {
        if (i >= max) {
          if (loop) return 0
          setPlaying(false)
          return i
        }
        return i + 1
      })
    }, intervalMs / speed)
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [playing, intervalMs, speed, max, loop])

  const play = useCallback(() => {
    setIndex((i) => (i >= max ? 0 : i))
    setPlaying(true)
  }, [max])
  const pause = useCallback(() => setPlaying(false), [])
  return {
    index,
    count,
    playing,
    speed,
    atEnd: index >= max,
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    next: () => {
      setPlaying(false)
      setIndex((i) => Math.min(max, i + 1))
    },
    prev: () => {
      setPlaying(false)
      setIndex((i) => Math.max(0, i - 1))
    },
    seek: (i: number) => {
      setPlaying(false)
      setIndex(Math.max(0, Math.min(max, Math.round(i))))
    },
    reset: () => {
      setPlaying(false)
      setIndex(0)
    },
    setSpeed,
  }
}

/** True when the user prefers reduced motion. Use to drop transforms and transitions. */
export function useCalmMotion(): boolean {
  return useReducedMotion() ?? false
}
