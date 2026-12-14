import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { Slider as S } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import type { Timeline } from './useTimeline'
import { cn } from '@/lib/utils'

/**
 * Play / pause / step / scrub controls for a Timeline. Keyboard: Space toggles, arrows step,
 * Home resets, when focus is inside the simulator (see SimulatorFrame).
 */
export function Transport({
  t,
  labels,
  className,
  showSpeed = true,
}: {
  t: Timeline
  /** Optional label per step, used for the scrubber's aria-valuetext */
  labels?: string[]
  className?: string
  showSpeed?: boolean
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)} data-transport>
      <div className="flex items-center gap-1">
        <Button size="icon-sm" variant="ghost" onClick={t.reset} aria-label="Reset to the first step">
          <RotateCcw />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={t.prev}
          disabled={t.index === 0}
          aria-label="Previous step"
        >
          <SkipBack />
        </Button>
        <Button size="icon" variant="primary" onClick={t.toggle} aria-label={t.playing ? 'Pause' : 'Play'}>
          {t.playing ? <Pause /> : <Play />}
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={t.next} disabled={t.atEnd} aria-label="Next step">
          <SkipForward />
        </Button>
      </div>
      {t.count < 2 ? (
        // A one-step timeline has nothing to scrub (and Radix cannot place a thumb when min = max).
        <span className="h-5 min-w-40 flex-1" aria-hidden />
      ) : (
        <S.Root
          className="relative flex h-5 min-w-40 flex-1 touch-none select-none items-center"
          value={[t.index]}
          min={0}
          max={Math.max(0, t.count - 1)}
          step={1}
          onValueChange={(v) => t.seek(v[0] ?? 0)}
        >
          <S.Track className="relative h-1 grow rounded-full bg-surface-3">
            <S.Range className="absolute h-full rounded-full bg-accent" />
          </S.Track>
          <S.Thumb
            aria-label="Step"
            aria-valuetext={
              labels?.[t.index]
                ? `Step ${t.index + 1} of ${t.count}: ${labels[t.index]}`
                : `Step ${t.index + 1} of ${t.count}`
            }
            className="block size-4 rounded-full border-2 border-accent bg-bg shadow"
          />
        </S.Root>
      )}
      <span className="font-mono text-xs tabular-nums text-ink-muted" aria-hidden>
        {t.index + 1}/{t.count}
      </span>
      {showSpeed && (
        <Segmented
          size="sm"
          label="Playback speed"
          value={String(t.speed)}
          onChange={(v) => t.setSpeed(Number(v))}
          options={[
            { value: '0.5', label: '0.5×' },
            { value: '1', label: '1×' },
            { value: '2', label: '2×' },
          ]}
        />
      )}
    </div>
  )
}
