/// <reference lib="webworker" />
// The engine runs here, off the main thread. Messages follow src/engine/protocol.ts.
import type { EngineRequest, EngineResponse, LoadResult } from './protocol'
import { banner, buildLab, evaluate, type MachineDefinition } from './runtime'
import type { Machine } from './machine'
import type { LabDefinition } from '@/labs/lab-types'

const loaders = import.meta.glob('../labs/data/*.ts')

let def: MachineDefinition | null = null
/** Extra lines printed after the standard login banner (the playground's welcome) */
let bannerExtra = ''
let machine: Machine | null = null
let cols = 80

async function load(labId: string): Promise<LoadResult> {
  const loader = loaders[`../labs/data/${labId}.ts`]
  if (!loader) throw new Error(`Unknown lab ${labId}`)
  const mod = (await loader()) as { lab?: LabDefinition }
  if (!mod.lab) throw new Error(`Lab ${labId} has no definition`)
  def = mod.lab
  bannerExtra = ''
  return fresh()
}

/** The free practice machine of /playground: a lab without checks, defined next to its page. */
async function loadPlayground(): Promise<LoadResult> {
  const mod = await import('@/features/playground/machine')
  def = mod.playgroundMachine
  bannerExtra = mod.PLAYGROUND_BANNER
  return fresh()
}

function fresh(): LoadResult {
  if (!def) throw new Error('No lab loaded')
  machine = buildLab(def)
  machine.s.cols = cols
  return {
    banner: banner(machine) + bannerExtra,
    prompt: machine.prompt(),
    checks: evaluate(def, machine),
    home: machine.top().home,
  }
}

function need(): { m: Machine; d: MachineDefinition } {
  if (!machine || !def) throw new Error('No lab loaded')
  return { m: machine, d: def }
}

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = async (e: MessageEvent<EngineRequest>) => {
  const req = e.data
  const reply = (r: EngineResponse) => scope.postMessage(r)
  try {
    switch (req.type) {
      case 'load':
        return reply({ id: req.id, ok: true, result: await load(req.labId) })
      case 'playground':
        return reply({ id: req.id, ok: true, result: await loadPlayground() })
      case 'reset':
        return reply({ id: req.id, ok: true, result: fresh() })
      case 'run': {
        const { m, d } = need()
        const r = m.run(req.line)
        return reply({ id: req.id, ok: true, result: { ...r, checks: evaluate(d, m) } })
      }
      case 'complete':
        return reply({ id: req.id, ok: true, result: need().m.complete(req.line, req.cursor) })
      case 'resize':
        cols = Math.max(20, Math.min(400, req.cols))
        if (machine) machine.s.cols = cols
        return reply({ id: req.id, ok: true, result: null })
      case 'readFile':
        return reply({ id: req.id, ok: true, result: need().m.uiRead(req.path) })
      case 'writeFile': {
        const { m, d } = need()
        const w = m.uiWrite(req.path, req.content)
        return reply({
          id: req.id,
          ok: true,
          result: w.ok ? { ok: true, checks: evaluate(d, m), ...(w.note ? { note: w.note } : {}) } : w,
        })
      }
      case 'listDir':
        return reply({ id: req.id, ok: true, result: need().m.uiList(req.path) })
      case 'checks': {
        const { m, d } = need()
        return reply({ id: req.id, ok: true, result: evaluate(d, m) })
      }
    }
  } catch (err) {
    reply({ id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}
