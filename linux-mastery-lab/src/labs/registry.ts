// The lab catalogue comes from src/generated/labs-catalog.json (extracted from each lab file's
// `meta` by scripts/build-content.mjs) so it ships without the lab definitions. The full lab in
// src/labs/data/<id>.ts is loaded with the lab page.
import catalog from '@/generated/labs-catalog.json'
import type { LabMeta } from './types'

const loaders = import.meta.glob('./data/*.ts')

export const labs: LabMeta[] = (catalog as LabMeta[])
  .slice()
  .sort((a, b) => (a.kind === b.kind ? a.order - b.order : a.kind === 'starter' ? -1 : 1))
export const labsById = new Map(labs.map((l) => [l.id, l]))
export const labsForLesson = (lessonId: string) => labs.filter((l) => l.lesson === lessonId)

export async function loadLabModule(id: string): Promise<Record<string, unknown> | null> {
  const loader = loaders[`./data/${id}.ts`]
  return loader ? ((await loader()) as Record<string, unknown>) : null
}
