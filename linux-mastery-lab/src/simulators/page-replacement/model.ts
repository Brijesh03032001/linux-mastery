// Page replacement algorithms as pure functions. The Clock variant follows Lesson 2.2:
// a newly loaded page gets accessed bit 1; to find a victim the hand clears 1 bits and
// evicts the first page whose bit is 0; the hand then moves past the replaced frame.

export type Algorithm = 'FIFO' | 'LRU' | 'CLOCK' | 'OPT'
export const ALGORITHMS: Algorithm[] = ['FIFO', 'LRU', 'CLOCK', 'OPT']
export const ALGORITHM_LABEL: Record<Algorithm, string> = {
  FIFO: 'FIFO',
  LRU: 'LRU',
  CLOCK: 'Clock',
  OPT: 'OPT',
}

export interface Step {
  /** index into the reference string */
  i: number
  page: number
  hit: boolean
  /** frame contents after this reference (null = free) */
  frames: (number | null)[]
  /** frame index that received the page on a fault */
  loadedInto: number | null
  evicted: number | null
  /** Clock only: accessed bits after this reference, and the hand position */
  bits?: number[]
  hand?: number
  /** Clock only: frames whose bit the hand cleared while searching */
  cleared?: number[]
  note: string
}

export interface Run {
  steps: Step[]
  faults: number
  hits: number
}

export function parseReferenceString(text: string): { pages: number[]; error: string | null } {
  const tokens = text.split(/[\s,]+/).filter(Boolean)
  if (!tokens.length) return { pages: [], error: 'Enter at least one page number.' }
  const pages: number[] = []
  for (const t of tokens) {
    if (!/^\d{1,2}$/.test(t)) return { pages: [], error: `"${t}" is not a page number from 0 to 99.` }
    pages.push(Number(t))
  }
  if (pages.length > 40) return { pages: pages.slice(0, 40), error: 'Only the first 40 references are used.' }
  return { pages, error: null }
}

export function simulate(algo: Algorithm, refs: number[], frameCount: number): Run {
  const n = Math.max(1, Math.floor(frameCount))
  const frames: (number | null)[] = Array(n).fill(null)
  const steps: Step[] = []
  let faults = 0
  // FIFO: load order queue of frame indices. LRU: last-use time per frame.
  const loadedAt: number[] = Array(n).fill(-1)
  const lastUse: number[] = Array(n).fill(-1)
  const bits: number[] = Array(n).fill(0)
  let hand = 0

  refs.forEach((page, i) => {
    const at = frames.indexOf(page)
    if (at !== -1) {
      lastUse[at] = i
      if (algo === 'CLOCK') bits[at] = 1
      steps.push({
        i,
        page,
        hit: true,
        frames: [...frames],
        loadedInto: null,
        evicted: null,
        ...(algo === 'CLOCK' ? { bits: [...bits], hand } : {}),
        note:
          algo === 'CLOCK'
            ? `Page ${page} is already in frame ${at}: a hit. Its accessed bit is set to 1.`
            : algo === 'LRU'
              ? `Page ${page} is already in frame ${at}: a hit. It becomes the most recently used.`
              : `Page ${page} is already in frame ${at}: a hit.`,
      })
      return
    }
    faults++
    const free = frames.indexOf(null)
    let victim: number
    let cleared: number[] = []
    let reason: string
    if (free !== -1) {
      victim = free
      reason = `a free frame (${free}) is available, so nothing is evicted.`
    } else if (algo === 'FIFO') {
      victim = argMin(loadedAt)
      reason = `FIFO evicts page ${frames[victim]}, which arrived first.`
    } else if (algo === 'LRU') {
      victim = argMin(lastUse)
      reason = `LRU evicts page ${frames[victim]}, unused for the longest time (last used at reference ${lastUse[victim]! + 1}).`
    } else if (algo === 'OPT') {
      const next = frames.map((p) => {
        const j = refs.indexOf(p as number, i + 1)
        return j === -1 ? Infinity : j
      })
      victim = argMax(next)
      const nv = next[victim]!
      reason =
        nv === Infinity
          ? `OPT evicts page ${frames[victim]}, which is never used again.`
          : `OPT evicts page ${frames[victim]}, needed furthest in the future (reference ${nv + 1}).`
    } else {
      // CLOCK: sweep, clearing 1 bits, until a 0 bit is under the hand.
      while (bits[hand] === 1) {
        bits[hand] = 0
        cleared.push(hand)
        hand = (hand + 1) % n
      }
      victim = hand
      reason =
        cleared.length > 0
          ? `the hand cleared the bit of frame${cleared.length > 1 ? 's' : ''} ${unique(cleared).join(', ')} (second chance), then evicted page ${frames[victim]} whose bit was 0.`
          : `the hand found page ${frames[victim]} with bit 0 and evicted it.`
    }
    const evicted = frames[victim] ?? null
    frames[victim] = page
    loadedAt[victim] = i
    lastUse[victim] = i
    if (algo === 'CLOCK') {
      bits[victim] = 1
      // The hand moves past the frame it just filled (only when it chose the frame by sweeping).
      if (free === -1) hand = (victim + 1) % n
    }
    cleared = unique(cleared)
    steps.push({
      i,
      page,
      hit: false,
      frames: [...frames],
      loadedInto: victim,
      evicted,
      ...(algo === 'CLOCK' ? { bits: [...bits], hand, cleared } : {}),
      note: `Page ${page} is not in memory: a page fault. ${capitalise(reason)}`,
    })
  })
  return { steps, faults, hits: refs.length - faults }
}

/** Faults for every algorithm across a range of frame counts (for the comparison chart). */
export function faultCurve(refs: number[], maxFrames = 7): Record<Algorithm, number[]> {
  const out = {} as Record<Algorithm, number[]>
  for (const a of ALGORITHMS)
    out[a] = Array.from({ length: maxFrames }, (_, k) => simulate(a, refs, k + 1).faults)
  return out
}

/** Frame counts f where FIFO with f+1 frames faults more than with f frames. */
export function beladyPoints(refs: number[], maxFrames = 7): number[] {
  const f = faultCurve(refs, maxFrames).FIFO
  const out: number[] = []
  for (let k = 0; k + 1 < f.length; k++) if (f[k + 1]! > f[k]!) out.push(k + 1)
  return out
}

function argMin(a: number[]) {
  let b = 0
  for (let i = 1; i < a.length; i++) if (a[i]! < a[b]!) b = i
  return b
}
function argMax(a: number[]) {
  let b = 0
  for (let i = 1; i < a.length; i++) if (a[i]! > a[b]!) b = i
  return b
}
const unique = (a: number[]) => [...new Set(a)]
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const PRESETS: { id: string; label: string; refs: string; frames: number; why: string }[] = [
  {
    id: 'lesson',
    label: 'Lesson 2.2 example',
    refs: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1',
    frames: 3,
    why: 'The worked example from Lesson 2.2: with 3 frames FIFO makes 15 faults, LRU 12 and OPT 9.',
  },
  {
    id: 'belady',
    label: 'Belady’s anomaly',
    refs: '1 2 3 4 1 2 5 1 2 3 4 5',
    frames: 3,
    why: 'With FIFO, going from 3 to 4 frames raises the faults from 9 to 10. LRU goes from 10 to 8.',
  },
  {
    id: 'loop',
    label: 'Looping scan',
    refs: '1 2 3 4 1 2 3 4 1 2 3 4 1 2 3 4 1 2 3 4',
    frames: 3,
    why: 'A loop over 4 pages with 3 frames: LRU always evicts the page needed next, so every reference faults.',
  },
]
