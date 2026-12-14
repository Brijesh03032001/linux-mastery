// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import SystemdStatesSimulator from './index'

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
      <SystemdStatesSimulator />
    </MemoryRouter>,
  )

describe('systemd-states simulator (smoke)', () => {
  it('renders the tour and steps through it', () => {
    mount()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/systemd unit states/)
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getByRole('log').textContent).toMatch(/systemctl stop nginx/)
  })

  it('shows the masked error from Lesson 6.2 when starting a masked unit', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: /^systemctl mask nginx\./ }))
    fireEvent.click(screen.getByRole('button', { name: /^systemctl start nginx\./ }))
    expect(screen.getByRole('log').textContent).toContain(
      'Failed to start nginx.service: Unit nginx.service is masked.',
    )
  })

  it('loads every scenario and steps to its end', () => {
    mount()
    for (const label of ['Incident 1', 'Incident 2', 'Incident 3', 'Incident 4', 'Static unit']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }))
      for (let i = 0; i < 12; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
      expect(screen.getByRole('log').textContent?.length).toBeGreaterThan(10)
    }
  })
})
