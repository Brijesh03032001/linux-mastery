// Main-thread client for the engine worker. Import this module lazily (lab pages only): it
// creates the worker, which pulls in the whole engine.
import type { EngineRequest, EngineResponse, ResponseMap } from './protocol'

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void }
type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never
type RequestBody = DistributiveOmit<EngineRequest, 'id'>

export class EngineClient {
  private worker: Worker
  private seq = 0
  private pending = new Map<number, Pending>()

  constructor() {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'lab-engine' })
    this.worker.onmessage = (e: MessageEvent<EngineResponse>) => {
      const msg = e.data
      const p = this.pending.get(msg.id)
      if (!p) return
      this.pending.delete(msg.id)
      if (msg.ok) p.resolve(msg.result)
      else p.reject(new Error(msg.error))
    }
    this.worker.onerror = (e) => {
      const err = new Error(e.message || 'The lab engine stopped unexpectedly')
      for (const p of this.pending.values()) p.reject(err)
      this.pending.clear()
    }
  }

  private send<T extends RequestBody['type']>(
    body: Extract<RequestBody, { type: T }>,
  ): Promise<ResponseMap[T]> {
    const id = ++this.seq
    return new Promise<ResponseMap[T]>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      this.worker.postMessage({ ...body, id } as EngineRequest)
    })
  }

  load(labId: string) {
    return this.send({ type: 'load', labId })
  }
  /** Start the free practice machine used by /playground (no checks). Reset rebuilds it. */
  playground() {
    return this.send({ type: 'playground' })
  }
  reset() {
    return this.send({ type: 'reset' })
  }
  run(line: string) {
    return this.send({ type: 'run', line })
  }
  complete(line: string, cursor: number) {
    return this.send({ type: 'complete', line, cursor })
  }
  resize(cols: number) {
    return this.send({ type: 'resize', cols })
  }
  readFile(path: string) {
    return this.send({ type: 'readFile', path })
  }
  writeFile(path: string, content: string) {
    return this.send({ type: 'writeFile', path, content })
  }
  listDir(path: string) {
    return this.send({ type: 'listDir', path })
  }
  checks() {
    return this.send({ type: 'checks' })
  }

  dispose() {
    this.worker.terminate()
    for (const p of this.pending.values()) p.reject(new Error('Engine disposed'))
    this.pending.clear()
  }
}

export function createEngineClient() {
  return new EngineClient()
}
