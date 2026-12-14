// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import LicenceChooserSimulator from './index'

afterEach(cleanup)

const renderSim = () =>
  render(
    <MemoryRouter>
      <LicenceChooserSimulator />
    </MemoryRouter>,
  )

describe('licence explorer (render)', () => {
  it('shows the not-legal-advice note', () => {
    renderSim()
    expect(screen.getByRole('note').textContent).toMatch(/Educational, not legal advice/)
  })

  it('switches off every copyleft obligation when nothing is distributed', () => {
    renderSim()
    expect(screen.getByRole('status').textContent).toMatch(/Triggered: .*GPLv2/)
    fireEvent.click(screen.getByRole('switch', { name: /You distribute it/ }))
    expect(screen.getByRole('status').textContent).toBe(
      'Nothing is triggered for any licence in this scenario.',
    )
  })

  it('triggers the AGPL for the lesson’s network-service scenario', () => {
    renderSim()
    fireEvent.click(screen.getByRole('button', { name: /offered as a network service/ }))
    expect(screen.getByRole('status').textContent).toMatch(/^Triggered: AGPL/)
  })
})
