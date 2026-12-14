import { useEffect, useState } from 'react'

/**
 * The id of the section nearest the top of the viewport, for "On this page" style navigation.
 * Returns null where IntersectionObserver is missing (tests, very old browsers).
 */
export function useActiveSection(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null)
  const key = ids.join('|')
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const els = key
      .split('|')
      .map((id) => (id ? document.getElementById(id) : null))
      .filter((e): e is HTMLElement => !!e)
    if (!els.length) return
    const visible = new Map<string, number>()
    const obs = new IntersectionObserver(
      (records) => {
        for (const r of records) {
          if (r.isIntersecting) visible.set(r.target.id, r.boundingClientRect.top)
          else visible.delete(r.target.id)
        }
        const first = [...visible.entries()].sort((a, b) => a[1] - b[1])[0]
        if (first) setActive(first[0])
      },
      { rootMargin: '-88px 0px -60% 0px' },
    )
    els.forEach((e) => obs.observe(e))
    return () => obs.disconnect()
  }, [key])
  return active
}
