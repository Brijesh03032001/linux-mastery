import { useEffect, useRef, useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useTheme } from '@/lib/theme'

let seq = 0
let mermaidPromise: Promise<(typeof import('mermaid'))['default']> | null = null
const loadMermaid = () => (mermaidPromise ??= import('mermaid').then((m) => m.default))

/** Render Mermaid source to SVG with the site's colours. */
async function renderSvg(source: string, dark: boolean): Promise<string> {
  const mermaid = await loadMermaid()
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: v('--font-sans-family') || 'Ubuntu, sans-serif',
    themeVariables: {
      darkMode: dark,
      background: v('--surface'),
      primaryColor: v('--surface-2'),
      primaryTextColor: v('--ink'),
      primaryBorderColor: v('--accent'),
      secondaryColor: v('--accent-soft-solid') || v('--surface-3'),
      tertiaryColor: v('--surface-3'),
      lineColor: v('--ink-muted'),
      textColor: v('--ink'),
      fontSize: '15px',
    },
  })
  const { svg } = await mermaid.render(`dgm-${++seq}`, source)
  // Mermaid sizes the SVG to 100% of its container, which shrinks wide diagrams until the labels
  // are unreadable; the container scrolls sideways when a diagram needs more room.
  // Shrink wide diagrams to fit the column, but never below 72% of their natural size.
  const natural = Number(svg.match(/max-width:\s*([\d.]+)px/)?.[1] ?? 0)
  if (!natural) return svg
  const floor = Math.ceil(natural * 0.72)
  return svg.replace(
    /max-width:\s*[\d.]+px;?/,
    `max-width: ${Math.ceil(natural)}px; width: max(100%, ${floor}px);`,
  )
}

/**
 * A diagram written as Mermaid inside the lesson text. Loads Mermaid only when the diagram comes
 * near the viewport, follows the theme, and opens larger in a dialog.
 */
export function Diagram({ source, title }: { source: string; title?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const dark = useTheme((s) => s.resolved === 'dark')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setVisible(true), {
      rootMargin: '400px 0px',
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    let live = true
    renderSvg(source, dark).then(
      (s) => live && setSvg(s),
      (e) => live && setError(e instanceof Error ? e.message : 'This diagram could not be drawn.'),
    )
    return () => {
      live = false
    }
  }, [visible, source, dark])

  const label = title || 'Diagram'
  return (
    <figure className="not-prose my-2">
      <div
        ref={ref}
        className="group relative min-h-48 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface p-4"
        tabIndex={0}
        role="region"
        aria-label={`${title || 'Diagram'} (scrolls sideways when wide)`}
      >
        {svg ? (
          <div
            role="img"
            aria-label={label}
            className="min-w-full [&_svg]:mx-auto [&_svg]:block [&_svg]:!h-auto"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : error ? (
          <pre className="whitespace-pre-wrap text-sm text-ink-muted">{source}</pre>
        ) : (
          <div className="grid h-40 place-items-center text-sm text-ink-faint" aria-hidden>
            Drawing the diagram…
          </div>
        )}
        {svg && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink-muted opacity-0 transition-opacity hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
          >
            <Maximize2 className="size-3.5" aria-hidden /> Enlarge
          </button>
        )}
      </div>
      {title && <figcaption className="mt-2 text-center text-sm text-ink-muted">{title}</figcaption>}
      <Dialog open={open} onOpenChange={setOpen}>
        {open && svg && (
          <DialogContent title={label} wide>
            <div
              role="img"
              aria-label={label}
              className="overflow-auto rounded-[var(--radius-card)] border border-line bg-surface p-6 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-none"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </DialogContent>
        )}
      </Dialog>
    </figure>
  )
}
