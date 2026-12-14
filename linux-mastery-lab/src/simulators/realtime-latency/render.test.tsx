// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import RealtimeLatencySimulator from './index'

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
      <RealtimeLatencySimulator />
    </MemoryRouter>,
  )

describe('realtime-latency simulator (smoke)', () => {
  it('renders both histograms with the deadline and a summary table', () => {
    mount()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Real-time latency/)
    const charts = screen
      .getAllByRole('img')
      .filter((el) => /histogram of 100,000/.test(el.getAttribute('aria-label') ?? ''))
    expect(charts).toHaveLength(2)
    expect(screen.getByText(/Summary \(illustrative\)/)).toBeTruthy()
  })

  it('switches to the inversion tab and steps the Gantt charts', async () => {
    mount()
    const trigger = screen.getByRole('tab', { name: /Priority inversion/ })
    await act(async () => {
      fireEvent.mouseDown(trigger)
      fireEvent.click(trigger)
    })
    expect(screen.getByText('Without priority inheritance')).toBeTruthy()
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getAllByText(/M outranks L and runs\./).length).toBeGreaterThan(0)
  })
})
