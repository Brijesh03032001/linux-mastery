// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import ContainersVmsSimulator from './index'

afterEach(cleanup)

const renderSim = () =>
  render(
    <MemoryRouter>
      <ContainersVmsSimulator />
    </MemoryRouter>,
  )

describe('containers vs VMs simulator (render)', () => {
  it('starts as a plain process and isolates the process list when the PID namespace is switched on', async () => {
    renderSim()
    expect(screen.getByText(/Every process on the host/)).toBeTruthy()
    const pid = screen.getByRole('button', { name: 'pid: PID namespace' })
    expect(pid.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(pid)
    expect(pid.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('status').textContent).toMatch(/PID namespace on/)
    expect(await screen.findByText(/Only its own tree: itself as PID 1/)).toBeTruthy()
  })

  it('keeps the host kernel after a preset switches everything on', () => {
    renderSim()
    fireEvent.click(screen.getByRole('button', { name: 'Everything on' }))
    expect(screen.getAllByText(/The host’s kernel: 6\.8\.0-49-generic/).length).toBeGreaterThan(0)
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/8 of 8 namespaces/)
  })
})
