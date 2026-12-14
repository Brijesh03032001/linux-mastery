// @vitest-environment jsdom
// Smoke test for /playground. jsdom has neither Web Workers nor a canvas for xterm, so the engine
// client runs the real engine in-process (the same calls the worker makes) and the terminal is a
// small stand-in that exposes the same handle (runCommand) and prints the engine's output.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useEffect, useImperativeHandle, useState } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import type { LabTerminalProps } from '@/features/terminal/LabTerminal'
import PlaygroundPage from '@/pages/PlaygroundPage'
import { playgroundHref } from './commands'

vi.mock('@/engine/client', async () => {
  const { banner, buildLab } = await import('@/engine/runtime')
  const { stripAnsi } = await import('@/engine/util')
  const { playgroundMachine, PLAYGROUND_BANNER } = await import('./machine')
  type M = ReturnType<typeof buildLab>
  class FakeClient {
    m: M | null = null
    calls: string[] = []
    fresh() {
      this.m = buildLab(playgroundMachine)
      return {
        banner: banner(this.m) + PLAYGROUND_BANNER,
        prompt: this.m.prompt(),
        checks: [],
        home: this.m.top().home,
      }
    }
    async playground() {
      this.calls.push('playground')
      return this.fresh()
    }
    async load() {
      throw new Error('the playground never loads a lab')
    }
    async reset() {
      this.calls.push('reset')
      return this.fresh()
    }
    async run(line: string) {
      const r = (this.m as M).run(line)
      return { ...r, output: stripAnsi(r.output), checks: [] }
    }
    async complete(line: string, cursor: number) {
      return { line, cursor, candidates: [] }
    }
    async resize() {
      return null
    }
    dispose() {}
  }
  return { EngineClient: FakeClient, createEngineClient: () => new FakeClient() }
})

vi.mock('@/features/terminal/LabTerminal', () => ({
  default: function FakeTerminal({ backend, session, ref }: LabTerminalProps) {
    const [lines, setLines] = useState<string[]>([])
    useEffect(() => {
      if (session) setLines([`session ${session.key}`])
    }, [session])
    useImperativeHandle(
      ref,
      () => ({
        focus() {},
        runCommand(line: string) {
          void backend?.run(line).then((r) => setLines((l) => [...l, `$ ${line}`, r.output]))
        },
      }),
      [backend],
    )
    return (
      <section aria-label="Fake terminal">
        <pre data-testid="screen">{lines.join('\n')}</pre>
      </section>
    )
  },
}))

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
  Element.prototype.scrollIntoView ??= function () {}
})
afterEach(cleanup)

function Where() {
  const loc = useLocation()
  return <output data-testid="where">{loc.pathname + loc.search}</output>
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/playground" element={<PlaygroundPage />} />
        <Route path="*" element={<p>elsewhere</p>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  )

const screenText = () => screen.getByTestId('screen').textContent ?? ''

describe('/playground', () => {
  it('starts a playground session, labelled as simulated', async () => {
    renderAt('/playground')
    expect(screen.getByRole('heading', { level: 1, name: 'Practise in a Linux terminal' })).toBeTruthy()
    expect(screen.getAllByText('Simulated shell').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /What differs from real Linux/ })).toBeTruthy()
    await waitFor(() => expect(screenText()).toBe('session 1'))
  })

  it('runs the commands sent with ?cmd= once, then clears them from the address bar', async () => {
    renderAt(playgroundHref(['chmod u+x ~/deploy.sh', 'ls -l ~/deploy.sh'], 'chmod'))
    const notice = (_: string, el: Element | null) =>
      el?.tagName === 'P' && /^2 commands from the chmod page/.test(el.textContent ?? '')
    expect(await screen.findByText(notice)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Back to chmod/ }).getAttribute('href')).toBe('/commands/chmod')
    await waitFor(() => expect(screenText()).toContain('-rwxr--r-- 1 learner learner'))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/playground'))
    expect(screenText().match(/\$ chmod u\+x/g)).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    await waitFor(() => expect(screen.queryByText(notice)).toBeNull())
  })

  it('runs "Things to try" items and resets the machine', async () => {
    renderAt('/playground')
    await waitFor(() => expect(screenText()).toBe('session 1'))
    const panel = screen.getByRole('region', { name: 'Things to try' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Run pwd' }))
    await waitFor(() => expect(screenText()).toContain('/home/learner'))
    fireEvent.click(within(panel).getByRole('button', { name: 'Run chmod u+x ~/deploy.sh' }))
    await waitFor(() => expect(screenText()).toContain('$ chmod u+x ~/deploy.sh'))

    fireEvent.click(screen.getByRole('button', { name: 'Reset the playground machine' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reset the playground?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(screenText()).toBe('session 2'))
    // the machine is fresh again: the script lost its execute bit
    fireEvent.click(within(panel).getByRole('button', { name: 'Run ls -l ~/deploy.sh' }))
    await waitFor(() => expect(screenText()).toContain('-rw-r--r-- 1 learner learner'))
  })
})
