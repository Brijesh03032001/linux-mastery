// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import BootChainSimulator from './index'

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
      <BootChainSimulator />
    </MemoryRouter>,
  )

describe('boot-chain simulator (smoke)', () => {
  it('walks the chain with the stage buttons and the arrow keys', async () => {
    mount()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Power on')
    fireEvent.click(screen.getByRole('button', { name: /^Stage 2: Bootloader/ }))
    // The detail panel cross-fades (AnimatePresence mode="wait"), so wait for the new heading.
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bootloader' }, { timeout: 2000 }),
    ).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('button', { name: /^Stage 2: Bootloader/ }), { key: 'ArrowRight' })
    expect(await screen.findByRole('heading', { level: 2, name: 'Kernel' }, { timeout: 2000 })).toBeTruthy()
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Stage 3: Kernel/)
  })

  it('breaks the chain at the initramfs and shows the lesson’s screen', async () => {
    mount()
    const breakMode = screen.getByRole('radio', { name: 'Break the chain' })
    await act(async () => {
      fireEvent.click(breakMode)
    })
    fireEvent.click(screen.getByRole('button', { name: /root device does not exist/ }))
    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getByText('(initramfs)')).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Stage 5a: systemd, PID 1, never reached/ })).toHaveProperty(
      'disabled',
      true,
    )
  })
})
