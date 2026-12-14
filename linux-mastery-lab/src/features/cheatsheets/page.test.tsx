// @vitest-environment jsdom
// Smoke tests for /cheatsheets and /cheatsheets/:id with the real generated content.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { manifest } from '@/content'
import CheatSheetsPage from '@/pages/CheatSheetsPage'

beforeAll(() => {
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
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
    root = null
    rootMargin = ''
    thresholds = []
  } as unknown as typeof IntersectionObserver
})
afterEach(cleanup)

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/cheatsheets" element={<CheatSheetsPage />} />
        <Route path="/cheatsheets/:id" element={<CheatSheetsPage />} />
      </Routes>
    </MemoryRouter>,
  )

describe('/cheatsheets', () => {
  it('shows every sheet: complete sheets, command sheets and lesson sheets by module', async () => {
    renderAt('/cheatsheets')
    expect(screen.getByRole('heading', { level: 1, name: 'Every cheat sheet, in one place' })).toBeTruthy()
    const nav = screen.getAllByRole('navigation', { name: 'Cheat sheets' })[0]!
    // command sheets arrive with the lazy command index
    expect(await within(nav).findByRole('link', { name: /Permissions and ownership/ })).toBeTruthy()
    expect(
      within(nav)
        .getByRole('link', { name: /Master Cheat Sheet/ })
        .getAttribute('href'),
    ).toBe('/cheatsheets/master')
    const lessonsWithSheets = manifest.lessons.filter((l) => l.hasCheat)
    const first = lessonsWithSheets[0]!
    expect(
      within(nav)
        .getByRole('link', { name: new RegExp(first.title) })
        .getAttribute('href'),
    ).toBe(`/cheatsheets/topic-${first.module}--${first.slug}`)
    for (const m of manifest.modules)
      expect(within(nav).getByText(`Module ${m.number} · ${m.title}`)).toBeTruthy()

    // the list filter
    fireEvent.change(within(nav).getByRole('searchbox', { name: 'Find a cheat sheet' }), {
      target: { value: 'systemd' },
    })
    expect(within(nav).queryByRole('link', { name: /Master Cheat Sheet/ })).toBeNull()
    expect(within(nav).getAllByRole('link').length).toBeGreaterThan(0)
  })
})

describe('/cheatsheets/:id', () => {
  it('renders a generated command sheet with copy buttons and a row filter', async () => {
    const print = vi.fn()
    window.print = print
    renderAt('/cheatsheets/cmd-permissions-and-ownership')
    expect(await screen.findByRole('heading', { level: 1, name: 'Permissions and ownership' })).toBeTruthy()
    const sheet = document.querySelector('[data-print-sheet]') as HTMLElement
    expect(within(sheet).getByRole('heading', { level: 2, name: 'chmod' })).toBeTruthy()
    expect(within(sheet).getByText('Set exact permissions with octal')).toBeTruthy()
    expect(within(sheet).getByRole('button', { name: 'Copy chmod 640 notes.txt' })).toBeTruthy()

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search this sheet' }), {
      target: { value: 'octal' },
    })
    await waitFor(() => expect(within(sheet).queryByText(/Make a script executable/)).toBeNull())
    expect(sheet.textContent).toContain('Set exact permissions with octal')
    expect(sheet.querySelector('mark')?.textContent).toBe('octal')
    expect(
      screen.getAllByRole('status').some((s) => /^1 of \d+ rows? match$/.test(s.textContent ?? '')),
    ).toBe(true)

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search this sheet' }), {
      target: { value: 'zzqx' },
    })
    expect(await screen.findByText(/Nothing on this sheet matches/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Print' }))
    expect(print).toHaveBeenCalled()
    expect(document.querySelector('style')?.textContent).toContain('@media print')
  })

  it('renders a lesson cheat sheet and filters its rows', async () => {
    renderAt('/cheatsheets/topic-systemd-and-services--systemd-basics')
    expect(await screen.findByRole('heading', { level: 1, name: /systemd/i })).toBeTruthy()
    const sheet = document.querySelector('[data-print-sheet]') as HTMLElement
    await waitFor(() => expect(within(sheet).getAllByRole('table').length).toBeGreaterThan(0))
    // commands in the first column of tables can be copied
    expect(within(sheet).getAllByRole('button', { name: /^Copy systemctl/ }).length).toBeGreaterThan(0)
    const before = within(sheet).getAllByRole('row').length
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search this sheet' }), {
      target: { value: 'status' },
    })
    await waitFor(() => expect(within(sheet).getAllByRole('row').length).toBeLessThan(before))
    expect(screen.getAllByRole('status').some((s) => /matching line/.test(s.textContent ?? ''))).toBe(true)
  })

  it('renders the two complete sheets', async () => {
    renderAt('/cheatsheets/commands')
    expect(await screen.findByRole('heading', { level: 1, name: /Commands Cheat Sheet/i })).toBeTruthy()
    await waitFor(() =>
      expect(document.querySelector('[data-print-sheet]')?.querySelectorAll('table').length).toBeGreaterThan(
        10,
      ),
    )
    cleanup()
    renderAt('/cheatsheets/master')
    expect(await screen.findByRole('heading', { level: 1, name: /Master Cheat Sheet/i })).toBeTruthy()
  })

  it('shows Not found for an unknown sheet', async () => {
    renderAt('/cheatsheets/topic-nope--nothing')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy()
    cleanup()
    renderAt('/cheatsheets/cmd-no-such-category')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy()
  })
})
