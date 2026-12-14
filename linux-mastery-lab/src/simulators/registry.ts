// Simulators are discovered from their folders: src/simulators/<id>/meta.ts (eager, tiny) and
// src/simulators/<id>/index.tsx (lazy, the component). No central list to edit.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { SimulatorMeta, SimulatorModule } from './types'

const metas = import.meta.glob<{ meta: SimulatorMeta }>('./*/meta.ts', { eager: true })
const components = import.meta.glob<SimulatorModule>('./*/index.tsx')

export const simulators: SimulatorMeta[] = Object.values(metas)
  .map((m) => m.meta)
  .sort((a, b) => a.order - b.order)

export const simulatorsById = new Map(simulators.map((s) => [s.id, s]))

const cache = new Map<string, LazyExoticComponent<ComponentType>>()
export function simulatorComponent(id: string): LazyExoticComponent<ComponentType> | null {
  const loader = components[`./${id}/index.tsx`]
  if (!loader) return null
  if (!cache.has(id)) cache.set(id, lazy(loader))
  return cache.get(id) ?? null
}

export const simulatorsForLesson = (lessonId: string) =>
  simulators.filter((s) => s.lessons.includes(lessonId))
