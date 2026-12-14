import { useCallback, useEffect, useRef, useState } from 'react'
import { loadPractice } from '@/content'
import { useAsync } from '@/lib/hooks'

export const usePracticeData = () => useAsync(loadPractice, [])

/** A pausable stopwatch. `elapsed` is in milliseconds and updates a few times a second while running. */
export function useStopwatch(tickMs = 200) {
  const since = useRef<number | null>(null)
  const acc = useRef(0)
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  const read = useCallback(() => acc.current + (since.current !== null ? Date.now() - since.current : 0), [])

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setElapsed(read()), tickMs)
    return () => clearInterval(t)
  }, [running, tickMs, read])

  const start = useCallback(() => {
    if (since.current !== null) return
    since.current = Date.now()
    setRunning(true)
  }, [])
  const pause = useCallback(() => {
    if (since.current === null) return
    acc.current += Date.now() - since.current
    since.current = null
    setRunning(false)
    setElapsed(acc.current)
  }, [])
  const reset = useCallback((autostart = false) => {
    acc.current = 0
    since.current = autostart ? Date.now() : null
    setRunning(autostart)
    setElapsed(0)
  }, [])
  const toggle = useCallback(() => (since.current === null ? start() : pause()), [start, pause])

  return { elapsed, running, start, pause, toggle, reset, read }
}

const INTERACTIVE =
  'button, a[href], input, textarea, select, summary, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="tab"], [role="option"], [role="menuitem"], [contenteditable="true"]'
const TYPING = 'input, textarea, select, [contenteditable="true"]'

/**
 * Page-level shortcuts. Keys are matched on `event.key` ("Space" for the space bar). Space and Enter
 * are left alone when a control has focus (so buttons and checkboxes keep their own behaviour);
 * letters and digits are left alone only while typing. Nothing fires while a modal dialog is open.
 */
export function useHotkeys(map: Record<string, (e: KeyboardEvent) => void>, enabled = true) {
  const ref = useRef(map)
  useEffect(() => {
    ref.current = map
  })
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const name = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toLowerCase() : e.key
      const fn = ref.current[name]
      if (!fn) return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest(TYPING)) return
      if ((name === 'Space' || name === 'Enter') && t?.closest(INTERACTIVE)) return
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="dialog"][aria-modal="true"], [role="alertdialog"]',
        )
      )
        return
      e.preventDefault()
      fn(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}

/** Announces timer milestones once each: a warning before the target and the moment it passes. */
export function useTimerAnnouncer(
  elapsedMs: number,
  targetSeconds: number,
  key: string | number,
  warnAt = 15,
) {
  const [message, setMessage] = useState('')
  const said = useRef({ warn: false, over: false })
  useEffect(() => {
    said.current = { warn: false, over: false }
    setMessage('')
  }, [key, targetSeconds])
  const remaining = targetSeconds - elapsedMs / 1000
  useEffect(() => {
    const s = said.current
    if (!s.over && remaining <= 0) {
      s.over = true
      s.warn = true
      setMessage(
        'Time budget reached. The clock keeps counting overtime; carry on or move to the next question.',
      )
    } else if (!s.warn && targetSeconds > warnAt * 2 && remaining <= warnAt && remaining > 0) {
      s.warn = true
      setMessage(`${warnAt} seconds left in the time budget.`)
    }
  }, [remaining, targetSeconds, warnAt])
  return message
}
