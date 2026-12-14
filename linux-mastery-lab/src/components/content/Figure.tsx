import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import { Maximize2, Minus, Plus, RotateCcw, Workflow, Image as ImageIcon } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { asset } from '@/content'
import { useTheme } from '@/lib/theme'
import { clamp } from '@/lib/utils'

interface Props {
  src: string
  alt: string
  caption?: string
  w?: number
  h?: number
  mermaid?: string
}

export function Figure({ src, alt, caption, w, h, mermaid }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <figure className="my-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative block w-full overflow-hidden rounded-[var(--radius-card)] border border-line bg-white p-3 transition-shadow hover:shadow-lg"
          aria-label={`Enlarge diagram: ${alt}`}
        >
          <img
            src={asset(src)}
            alt={alt}
            width={w}
            height={h}
            loading="lazy"
            decoding="async"
            className="mx-auto h-auto max-h-[520px] w-auto max-w-full"
            style={w && h ? { aspectRatio: `${w} / ${h}` } : undefined}
          />
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Maximize2 className="size-3.5" aria-hidden /> Zoom
          </span>
        </button>
        {open && (
          <DialogContent
            title={alt || 'Diagram'}
            description={
              mermaid
                ? 'Pan, zoom, or switch to the interactive diagram.'
                : 'Drag to pan, scroll or use the buttons to zoom.'
            }
            wide
          >
            <FigureViewer src={src} alt={alt} mermaid={mermaid} />
          </DialogContent>
        )}
      </Dialog>
      {(caption || alt) && (
        <figcaption className="mt-2 text-center text-sm text-ink-muted">{caption || alt}</figcaption>
      )}
    </figure>
  )
}

function FigureViewer({ src, alt, mermaid }: { src: string; alt: string; mermaid?: string }) {
  const [mode, setMode] = useState<'image' | 'interactive'>('image')
  const [scale, setScale] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  const zoom = (d: number) => setScale((s) => clamp(+(s * d).toFixed(3), 0.5, 6))
  const reset = () => {
    setScale(1)
    setPos({ x: 0, y: 0 })
  }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12)
  }
  const onDown = (e: PointerEvent) => {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }
  }
  const onMove = (e: PointerEvent) => {
    if (!drag.current) return
    setPos({
      x: drag.current.px + e.clientX - drag.current.x,
      y: drag.current.py + e.clientY - drag.current.y,
    })
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = 40
    if (e.key === '+' || e.key === '=') zoom(1.2)
    else if (e.key === '-') zoom(1 / 1.2)
    else if (e.key === '0') reset()
    else if (e.key === 'ArrowLeft') setPos((p) => ({ ...p, x: p.x + step }))
    else if (e.key === 'ArrowRight') setPos((p) => ({ ...p, x: p.x - step }))
    else if (e.key === 'ArrowUp') setPos((p) => ({ ...p, y: p.y + step }))
    else if (e.key === 'ArrowDown') setPos((p) => ({ ...p, y: p.y - step }))
    else return
    e.preventDefault()
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {mermaid && (
          <Segmented
            label="Diagram view"
            value={mode}
            onChange={(v) => {
              setMode(v)
              reset()
            }}
            options={[
              { value: 'image', label: 'Image' },
              { value: 'interactive', label: 'Interactive (Mermaid)' },
            ]}
          />
        )}
        <div className="ml-auto flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" onClick={() => zoom(1 / 1.2)} aria-label="Zoom out">
            <Minus />
          </Button>
          <span className="w-12 text-center font-mono text-xs tabular-nums text-ink-muted">
            {Math.round(scale * 100)}%
          </span>
          <Button size="icon-sm" variant="ghost" onClick={() => zoom(1.2)} aria-label="Zoom in">
            <Plus />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={reset} aria-label="Reset zoom">
            <RotateCcw />
          </Button>
        </div>
      </div>
      <div
        className="relative h-[65vh] cursor-grab touch-none overflow-hidden rounded-[var(--radius-card)] border border-line bg-white active:cursor-grabbing"
        onWheel={onWheel}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onKeyDown={onKey}
        tabIndex={0}
        role="img"
        aria-label={`${alt}. Use plus and minus to zoom, arrow keys to pan, 0 to reset.`}
      >
        <div
          className="absolute inset-0 grid place-items-center"
          style={{
            transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
            transformOrigin: 'center',
          }}
        >
          {mode === 'image' ? (
            <img src={asset(src)} alt="" className="max-h-full max-w-full select-none" draggable={false} />
          ) : (
            <MermaidView source={mermaid ?? ''} />
          )}
        </div>
        <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-black/55 px-2 py-0.5 text-[0.7rem] text-white">
          {mode === 'image' ? (
            <ImageIcon className="size-3" aria-hidden />
          ) : (
            <Workflow className="size-3" aria-hidden />
          )}
          {mode === 'image' ? 'Source diagram' : 'Rendered from the Mermaid source'}
        </span>
      </div>
    </div>
  )
}

let mermaidSeq = 0
function MermaidView({ source }: { source: string }) {
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const resolved = useTheme((s) => s.resolved)
  useEffect(() => {
    let cancelled = false
    void import('mermaid').then(async ({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'neutral',
        fontFamily: 'Ubuntu Sans Variable, Ubuntu, sans-serif',
      })
      try {
        const { svg } = await mermaid.render(`mmd-${++mermaidSeq}`, source)
        if (!cancelled) setSvg(svg)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not render this diagram')
      }
    })
    return () => {
      cancelled = true
    }
  }, [source, resolved])
  if (error) return <p className="p-6 text-sm text-danger">{error}</p>
  if (!svg) return <p className="p-6 text-sm text-neutral-500">Rendering…</p>
  return (
    <div
      className="max-h-full max-w-full [&_svg]:h-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
