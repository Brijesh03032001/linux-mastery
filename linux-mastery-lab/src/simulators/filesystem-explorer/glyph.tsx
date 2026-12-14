import { markerPath, MARKERS, series } from '../kit'

/**
 * A group's colour plus a shape, so colour is never the only cue. The kit has four marker
 * shapes; the fifth group gets a ring.
 */
export function GroupGlyph({
  index,
  size = 12,
  className,
}: {
  index: number
  size?: number
  className?: string
}) {
  const c = size / 2
  const r = size * 0.36
  const color = series(index)
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden>
      {index < MARKERS.length ? (
        <path d={markerPath(MARKERS[index]!, c, c, r)} fill={color} />
      ) : (
        <circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={size * 0.16} />
      )}
    </svg>
  )
}
