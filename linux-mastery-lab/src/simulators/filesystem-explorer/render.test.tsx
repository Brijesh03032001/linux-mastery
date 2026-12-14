// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import FilesystemExplorer from './index'
import { itemById, newRound } from './model'

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoopResizeObserver as unknown as typeof ResizeObserver

afterEach(cleanup)

const mount = () =>
  render(
    <MemoryRouter>
      <FilesystemExplorer />
    </MemoryRouter>,
  )

describe('filesystem-explorer (smoke)', () => {
  it('renders a tree that the keyboard can walk', async () => {
    mount()
    const tree = screen.getByRole('tree')
    const root = within(tree).getByRole('treeitem', { name: '/' })
    expect(root.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(root, { key: 'ArrowDown' })
    const bin = within(tree).getByRole('treeitem', { name: '/bin, symlink to /usr/bin' })
    expect(bin.getAttribute('aria-selected')).toBe('true')
    expect(await screen.findByRole('heading', { level: 2, name: '/bin' }, { timeout: 2000 })).toBeTruthy()
  })

  it('selects a row of the three-questions table and shows its answers', async () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: '/etc' }))
    expect(await screen.findByRole('heading', { level: 2, name: '/etc' }, { timeout: 2000 })).toBeTruthy()
    expect(screen.getAllByText('The administrator').length).toBeGreaterThan(0)
  })

  it('plays a round of “Where does it go?” with the keyboard', async () => {
    mount()
    const tab = screen.getByRole('tab', { name: /Where does it go/ })
    await act(async () => {
      fireEvent.mouseDown(tab)
      fireEvent.click(tab)
    })
    const first = itemById(newRound(1).order[0]!)!
    fireEvent.click(screen.getByRole('button', { name: `Put “${first.label}” in ${first.answers[0]}` }))
    expect(screen.getByText(/correct of 1 placed/)).toBeTruthy()
    expect(screen.getAllByText(first.explain).length).toBeGreaterThan(0)
  })
})
