import { describe, expect, it } from 'vitest'
import catalog from '@/generated/labs-catalog.json'
import type { LabMeta } from './types'

const modules = import.meta.glob<LabMeta>('./data/*.ts', { import: 'meta', eager: true })

describe('lab catalogue', () => {
  it('matches the meta exported by every lab file exactly', () => {
    const real = Object.values(modules).sort((a, b) => a.id.localeCompare(b.id))
    const listed = [...(catalog as LabMeta[])].sort((a, b) => a.id.localeCompare(b.id))
    expect(listed).toEqual(real)
    expect(listed).toHaveLength(18)
  })
})
