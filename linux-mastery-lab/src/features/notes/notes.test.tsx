// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useRef, useState } from 'react'
import { MemoryRouter } from 'react-router'
import { useProgress } from '@/store/progress'
import { emptyUserData, type Highlight as Item } from '@/store/types'
import { HighlightLayer } from './HighlightLayer'
import { toJson } from './io'
import NotesPage from '@/pages/NotesPage'

// jsdom has no CSS Custom Highlight API: a registry of Range sets is enough to observe painting.
class FakeHighlight extends Set<Range> {
  priority = 0
  constructor(...ranges: Range[]) {
    super(ranges)
  }
}
const registry = new Map<string, FakeHighlight>()

beforeAll(() => {
  Object.assign(globalThis, { Highlight: FakeHighlight })
  const css = (globalThis.CSS ?? {}) as Record<string, unknown>
  css.highlights = registry
  Object.assign(globalThis, { CSS: css })
  window.matchMedia ??= (q: string) =>
    ({
      matches: false,
      media: q,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList
  window.scrollTo = () => {}
  Range.prototype.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 200,
      right: 100,
      bottom: 220,
      width: 100,
      height: 20,
      x: 0,
      y: 200,
      toJSON: () => ({}),
    }) as DOMRect
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
})
beforeEach(() => {
  registry.clear()
  useProgress.setState({ ...emptyUserData(), hydrated: true, unlockedQueue: [] })
})
afterEach(cleanup)

const PAGE = '/learn/linux-foundations/kernel-vs-shell'
const item = (over: Partial<Item>): Item => ({
  id: 'h1',
  type: 'hl',
  page: PAGE,
  pageTitle: '1.1 Kernel vs shell',
  quote: 'ordinary user-space program',
  prefix: 'The shell is an ',
  suffix: ' that reads commands.',
  start: 0,
  end: 0,
  color: 'mint',
  note: '',
  heading: '',
  createdAt: 1,
  updatedAt: 1,
  ...over,
})

function Page({ intro }: { intro: string }) {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div>
      <div ref={ref} data-testid="root">
        <h2>Kernel and shell</h2>
        <p>{intro}The kernel is the privileged core of the system.</p>
        <p>
          The shell is an <em>ordinary</em> user-space program that reads commands.
        </p>
      </div>
      <HighlightLayer rootRef={ref} pageKey={PAGE} pageTitle="1.1 Kernel vs shell" />
    </div>
  )
}
function Harness() {
  const [intro, setIntro] = useState('')
  return (
    <>
      <button type="button" onClick={() => setIntro('Added sentence. ')}>
        edit content
      </button>
      <Page intro={intro} />
    </>
  )
}
const painted = (name: string) => [...(registry.get(name) ?? [])].map((r) => r.toString())

describe('HighlightLayer', () => {
  it('paints stored highlights without touching the DOM and follows content edits', async () => {
    act(() => useProgress.getState().upsertHighlight(item({ note: 'remember' })))
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    )
    const root = screen.getByTestId('root')
    const before = root.innerHTML
    await waitFor(() => expect(painted('lml-hl-mint').join('')).toBe('ordinary user-space program'))
    expect(painted('lml-hl-noted').join('')).toBe('ordinary user-space program')
    expect(root.innerHTML).toBe(before)
    fireEvent.click(screen.getByText('edit content'))
    await waitFor(() => expect(root.textContent).toContain('Added sentence.'))
    await waitFor(() => expect(painted('lml-hl-mint').join('')).toBe('ordinary user-space program'))
  })

  it('turns a selection into a highlight from the toolbar', async () => {
    render(
      <MemoryRouter>
        <Page intro="" />
      </MemoryRouter>,
    )
    const text = screen.getByText(/privileged core/).firstChild as Text
    const range = document.createRange()
    const at = text.data.indexOf('privileged core')
    range.setStart(text, at)
    range.setEnd(text, at + 'privileged core'.length)
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
    fireEvent.pointerUp(document)
    const amber = await screen.findByRole('button', { name: /highlight in amber/i })
    fireEvent.click(amber)
    const saved = Object.values(useProgress.getState().highlights)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      type: 'hl',
      page: PAGE,
      quote: 'privileged core',
      color: 'amber',
      heading: 'Kernel and shell',
    })
    expect(saved[0]?.prefix.endsWith('The kernel is the ')).toBe(true)
    await waitFor(() => expect(painted('lml-hl-amber')).toEqual(['privileged core']))
  })

  it('lists highlights and orphans in the drawer and saves a page note', async () => {
    act(() => {
      useProgress.getState().upsertHighlight(item({}))
      useProgress
        .getState()
        .upsertHighlight(item({ id: 'gone', quote: 'text that is not on the page', prefix: '', suffix: '' }))
    })
    render(
      <MemoryRouter>
        <Page intro="" />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /notes for this page/i }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('ordinary user-space program')
    expect(dialog.textContent).toMatch(/not on the page right now/i)
    const note = screen.getByLabelText('Note for this whole page')
    fireEvent.change(note, { target: { value: 'Rehearse this one.' } })
    fireEvent.blur(note)
    expect(useProgress.getState().highlights[`page:${PAGE}`]).toMatchObject({
      type: 'page',
      note: 'Rehearse this one.',
    })
  })

  it('degrades without the Highlight API', async () => {
    const saved = (globalThis.CSS as unknown as Record<string, unknown>).highlights
    delete (globalThis.CSS as unknown as Record<string, unknown>).highlights
    try {
      act(() => useProgress.getState().upsertHighlight(item({})))
      render(
        <MemoryRouter>
          <Page intro="" />
        </MemoryRouter>,
      )
      fireEvent.click(screen.getByRole('button', { name: /notes for this page/i }))
      const dialog = await screen.findByRole('dialog')
      expect(dialog.textContent).toMatch(/cannot paint highlights/i)
      expect(dialog.textContent).toContain('ordinary user-space program')
    } finally {
      ;(globalThis.CSS as unknown as Record<string, unknown>).highlights = saved
    }
  })
})

describe('Notes page', () => {
  it('filters, edits, deletes with undo and imports', async () => {
    act(() => {
      const s = useProgress.getState()
      s.upsertHighlight(item({}))
      s.upsertHighlight(item({ id: 'h2', quote: 'privileged core', color: 'coral', note: 'kernel mode' }))
      s.toggleBookmark({ id: `lesson:x`, kind: 'lesson', title: '1.1 Kernel vs shell', url: PAGE })
    })
    render(
      <MemoryRouter>
        <NotesPage />
      </MemoryRouter>,
    )
    expect(screen.getByText(/2 highlights and 0 page notes on 1 page/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'kernel mode' } })
    expect(screen.getByText(/1 match on 1 page/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: '' } })
    const go = screen.getAllByRole('link', { name: /go to/i })[0]
    expect(go?.getAttribute('href')).toBe(PAGE)

    fireEvent.click(screen.getAllByRole('button', { name: /^delete$/i })[0] as HTMLElement)
    expect(Object.keys(useProgress.getState().highlights)).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    expect(Object.keys(useProgress.getState().highlights)).toHaveLength(2)

    const file = new File([toJson([item({ id: 'imported', quote: 'reads commands' })])], 'notes.json', {
      type: 'application/json',
    })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })
    await screen.findByText(/imported 1 item/i)
    expect(useProgress.getState().highlights.imported).toBeTruthy()

    const bad = new File(['{"nope": true}'], 'bad.json', { type: 'application/json' })
    fireEvent.change(input, { target: { files: [bad] } })
    await screen.findByText(/not a notes export/i)
  })
})
