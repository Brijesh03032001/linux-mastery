import type { ComponentType } from 'react'

export interface SimulatorMeta {
  /** URL id, equal to the folder name */
  id: string
  title: string
  /** One sentence shown on cards */
  summary: string
  /** Lesson ids (module/lesson) this simulator illustrates; drives "Try it" links */
  lessons: string[]
  /** The six Phase 2 simulators */
  signature?: boolean
  order: number
  tags: string[]
}

export type SimulatorModule = { default: ComponentType }
