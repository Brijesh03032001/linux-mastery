// Full lab definitions. Each src/labs/data/<id>.ts exports `meta: LabMeta` and `lab: LabDefinition`.
// Text fields accept a tiny inline syntax: `code` and **bold**. Blank lines separate paragraphs, and a
// paragraph whose lines all start with "- " renders as a bullet list.
// Lab files import engine types only (never engine code), so the catalogue stays small.
import type { LabBuilder, Probe } from '@/engine/lab-api'

export interface LabCheck {
  id: string
  /** Shown in the brief; turns mint when the check passes */
  label: string
  /** Asserts on the final engine state, never on what was typed */
  test: (p: Probe) => boolean
}

export interface SolutionStep {
  command: string
  why: string
}

export interface WrongAttempt {
  label: string
  /** Commands that look plausible but must leave at least one check failing */
  commands: string[]
}

export interface LabDefinition {
  /** The situation, in a paragraph or two */
  story: string
  /** Optional numbered tasks shown under the objective */
  tasks?: string[]
  setup: (b: LabBuilder) => void
  /** Progressive hints, revealed one at a time: a nudge, a direction, nearly the answer */
  hints: readonly [string, string, string]
  checks: LabCheck[]
  solution: SolutionStep[]
  /** The "What you learned" note shown on success */
  learned: string
  wrongAttempts: WrongAttempt[]
  /** Files to pin in the Files panel */
  files?: string[]
}

export interface LabModule {
  meta: import('./types').LabMeta
  lab: LabDefinition
}
