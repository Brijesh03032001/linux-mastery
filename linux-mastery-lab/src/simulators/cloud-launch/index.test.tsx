// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import CloudLaunchSimulator from './index'

beforeAll(() => {
  // Radix sliders measure themselves; jsdom has no ResizeObserver.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
afterEach(cleanup)

const renderSim = () =>
  render(
    <MemoryRouter>
      <CloudLaunchSimulator />
    </MemoryRouter>,
  )

const terminal = () => screen.getByRole('region', { name: 'Laptop terminal, simulated' })

describe('cloud launch simulator (render)', () => {
  it('times out with no port-22 rule, and is refused before sshd starts', () => {
    renderSim()
    // Step to the network stage: the VM answers, but sshd is not up yet.
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    fireEvent.click(screen.getByRole('button', { name: /Try ssh now/ }))
    expect(terminal().textContent).toContain('ssh: connect to host 203.0.113.10 port 22: Connection refused')

    fireEvent.click(screen.getByRole('radio', { name: /No rule for port 22/ }))
    for (let i = 0; i < 9; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    fireEvent.click(screen.getByRole('button', { name: /Try ssh now/ }))
    expect(terminal().textContent).toContain(
      'ssh: connect to host 203.0.113.10 port 22: Connection timed out',
    )
  })

  it('states the interview answer', () => {
    renderSim()
    expect(screen.getByText('A virtual machine.')).toBeTruthy()
  })
})
