// Engine entry for direct (non-worker) use, e.g. in tests.
export { Machine } from './machine'
export { createBaseMachine, LAB_START } from './image'
export { LabBuilderImpl } from './builder'
export { createProbe } from './probe'
export { buildLab, evaluate, replay, banner } from './runtime'
export { SIM_DIFFERENCES } from './differences'
export type * from './protocol'
