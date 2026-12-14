// @vitest-environment jsdom
// Smoke tests for /commands and /commands/:name with the real generated command library. Other
// writers keep adding pages, so the assertions use chmod (the model page) and structure, not counts.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { loadCommandIndex } from '@/content'
import CommandsPage from '@/pages/CommandsPage'
import CommandPage from '@/pages/CommandPage'
import { catalog, searchCatalog } from '@/components/search/search'
import { parseFrom, parseQueuedCommands } from '@/features/playground/commands'
import { plural } from '@/lib/utils'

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
})
afterEach(cleanup)

function Where() {
  const loc = useLocation()
  return <output data-testid="where">{loc.pathname + loc.search + loc.hash}</output>
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/commands" element={<CommandsPage />} />
        <Route path="/commands/:name" element={<CommandPage />} />
        <Route path="*" element={<p>elsewhere</p>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  )

describe('/commands', () => {
  it('lists the library by category with a Start-here strip', async () => {
    const index = await loadCommandIndex()
    renderAt('/commands')
    expect(screen.getByRole('heading', { level: 1, name: 'Learn Linux commands' })).toBeTruthy()
    const section = await screen.findByRole('region', { name: /Permissions and ownership/ })
    const card = within(section).getByRole('link', { name: /^chmod/ })
    expect(card.getAttribute('href')).toBe('/commands/chmod')
    expect(screen.getByRole('heading', { name: 'The first commands to learn' })).toBeTruthy()
    const categories = new Set(index.map((e) => e.category)).size
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain(
      `${plural(index.length, 'command')} in ${plural(categories, 'category', 'categories')}`,
    )
    expect(screen.getByRole('navigation', { name: 'Command categories' })).toBeTruthy()
  })

  it('filters instantly, keeps the filter in the URL and shows an empty state', async () => {
    renderAt('/commands')
    await screen.findByRole('region', { name: /Permissions and ownership/ })
    const input = screen.getByRole('searchbox', { name: 'Filter commands' })
    fireEvent.change(input, { target: { value: 'executable' } })
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/commands?q=executable'))
    // the Start-here strip hides while filtering, so chmod appears once, as a result
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'The first commands to learn' })).toBeNull(),
    )
    expect(screen.getByRole('link', { name: /^chmod/ })).toBeTruthy()

    fireEvent.change(input, { target: { value: 'zzqx-no-such-command' } })
    expect(await screen.findByRole('heading', { name: 'No command matches' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear the filters' }))
    expect(await screen.findByRole('region', { name: /Permissions and ownership/ })).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/commands'))
  })

  it('keeps a #category hash on arrival and while filtering', async () => {
    renderAt('/commands#permissions-and-ownership')
    await screen.findByRole('region', { name: /Permissions and ownership/ })
    expect(screen.getByTestId('where').textContent).toBe('/commands#permissions-and-ownership')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Filter commands' }), {
      target: { value: 'mode' },
    })
    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/commands?q=mode#permissions-and-ownership'),
    )
  })

  it('filters by level and opens the best match with Enter', async () => {
    renderAt('/commands?level=beginner')
    await screen.findByRole('region', { name: /Permissions and ownership/ })
    const level = screen.getByRole('radiogroup', { name: 'Level' })
    expect(within(level).getByRole('radio', { name: 'Beginner' }).getAttribute('aria-checked')).toBe('true')
    const input = screen.getByRole('searchbox', { name: 'Filter commands' })
    fireEvent.change(input, { target: { value: 'chmod' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/commands/chmod'))
  })
})

describe('/commands/:name', () => {
  it('shows the header, the body, the outline and Run buttons for runnable examples', async () => {
    renderAt('/commands/chmod')
    expect(await screen.findByRole('heading', { level: 1, name: 'chmod' })).toBeTruthy()
    expect(screen.getByText('chmod [OPTION]... MODE[,MODE]... FILE...')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy the synopsis of chmod' })).toBeTruthy()
    expect(screen.getByText('coreutils')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: /Examples/ })).toBeTruthy()

    const outlines = screen.getAllByRole('navigation', { name: 'On this page' })
    expect(outlines.length).toBeGreaterThan(0)
    expect(within(outlines[0]!).getByRole('link', { name: 'Examples' }).getAttribute('href')).toBe(
      '#examples',
    )

    const runs = screen.getAllByRole('link', { name: /^Run in playground: / })
    expect(runs.length).toBeGreaterThanOrEqual(3)
    const url = new URL(runs[0]!.getAttribute('href') ?? '', 'https://x.test')
    expect(url.pathname).toBe('/playground')
    expect(parseQueuedCommands(url.searchParams)[0]).toMatch(/^chmod /)
    expect(parseFrom(url.searchParams)).toBe('chmod')

    // the primary action queues the first runnable example
    const tryFirst = screen.getByRole('link', { name: /Try the first example/ })
    expect(tryFirst.getAttribute('href')).toMatch(/^\/playground\?cmd=chmod/)

    // the lessons the page links to
    const lessons = await screen.findByRole('heading', { level: 2, name: 'Lessons' })
    expect(lessons).toBeTruthy()
    expect(screen.getByRole('link', { name: /Lesson 4\.3/ }).getAttribute('href')).toBe(
      '/learn/files-permissions-storage/users-groups-permissions-acls',
    )
  })

  it('links related commands only when they have pages', async () => {
    const index = await loadCommandIndex()
    const names = new Set(index.map((e) => e.name))
    renderAt('/commands/chmod')
    await screen.findByRole('heading', { level: 1, name: 'chmod' })
    const expected = ['chown', 'chgrp', 'umask', 'ls', 'stat'].filter((n) => names.has(n))
    if (expected.length) {
      const section = await screen.findByRole('region', { name: 'Related commands' })
      for (const n of expected)
        expect(within(section).getByRole('link', { name: new RegExp(`^${n}`) })).toBeTruthy()
    } else {
      expect(screen.queryByRole('region', { name: 'Related commands' })).toBeNull()
    }
  })

  it('shows Not found for a command without a page', async () => {
    renderAt('/commands/no-such-command')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy()
  })

  it('copies the synopsis and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderAt('/commands/chmod')
    fireEvent.click(await screen.findByRole('button', { name: 'Copy the synopsis of chmod' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('chmod [OPTION]... MODE[,MODE]... FILE...'))
    await waitFor(() =>
      expect(document.querySelector('[data-announcer]')?.textContent).toBe('Copied: the synopsis of chmod'),
    )
  })
})

describe('search palette catalogue', () => {
  it('lists every command, jumping to its page', async () => {
    const [items, index] = await Promise.all([catalog(), loadCommandIndex()])
    const commands = items.filter((i) => i.kind === 'command')
    expect(commands).toHaveLength(index.length)
    expect(commands.find((c) => c.title === 'chmod')).toMatchObject({
      url: '/commands/chmod',
      subtitle: 'Change who may read, write or execute a file or directory.',
    })
    expect(searchCatalog(items, 'chmod')[0]?.url).toBe('/commands/chmod')
    expect(items.some((i) => i.url === '/playground')).toBe(true)
    expect(items.some((i) => i.url === '/cheatsheets')).toBe(true)
  })
})
