// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import SshHandshakeSimulator from './index'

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
      <SshHandshakeSimulator />
    </MemoryRouter>,
  )

describe('SSH handshake simulator (render)', () => {
  it('starts at the TCP SYN and steps forward with the transport', () => {
    renderSim()
    expect(screen.getByRole('status').textContent).toMatch(
      /Step 1 of \d+, TCP connection to port 22\. SYN to port 22/,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getByRole('status').textContent).toMatch(/Step 2 of/)
  })

  it('reproduces attempt 1 and shows the exact timeout message at the end', () => {
    renderSim()
    fireEvent.click(screen.getByRole('button', { name: /Attempt 1/ }))
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getByRole('status').textContent).toContain(
      'ssh: connect to host 203.0.113.10 port 22: Connection timed out',
    )
    expect(screen.getByText(/Case Study 4, attempt 1: diagnosis/)).toBeTruthy()
  })
})
