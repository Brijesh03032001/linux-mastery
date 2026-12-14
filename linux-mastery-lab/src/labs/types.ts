// Catalogue-level lab data. The full lab definition (starting state, validators, hints,
// solution) lives next to it in the same file under src/labs/data/<id>.ts and is typed by the
// engine (src/engine). Each data file exports `meta: LabMeta` and `lab`.

export interface LabMeta {
  id: string
  title: string
  /** Lesson id (module/lesson) the lab practises */
  lesson: string
  kind: 'starter' | 'incident'
  difficulty: 'intro' | 'core' | 'advanced'
  minutes: number
  objective: string
  /** Guide id of the case study an incident lab is built from, e.g. "case-studies/ssh-wont-connect" */
  caseStudy?: string
  order: number
}
