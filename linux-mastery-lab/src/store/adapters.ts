// Storage behind an interface. Components never talk to IndexedDB or a server directly: the
// store calls whichever adapter is configured. Adding the Phase 6 backend means configuring
// ApiAdapter, nothing else.
import { createStore, get, set, del } from 'idb-keyval'
import { emptyUserData, type UserData } from './types'

export interface StorageAdapter {
  readonly name: string
  load(): Promise<UserData | null>
  save(data: UserData): Promise<void>
  clear(): Promise<void>
}

const KEY = 'user-data'

/** IndexedDB, in this browser only. Nothing leaves the device. */
export class LocalAdapter implements StorageAdapter {
  readonly name = 'local'
  private store = typeof indexedDB !== 'undefined' ? createStore('linux-mastery-lab', 'kv') : null
  private memory: UserData | null = null

  async load() {
    if (!this.store) return this.memory
    try {
      const data = await get<UserData>(KEY, this.store)
      return data ? migrate(data) : null
    } catch {
      return this.memory
    }
  }
  async save(data: UserData) {
    this.memory = data
    if (!this.store) return
    try {
      await set(KEY, data, this.store)
    } catch {
      /* private mode or quota: keep the in-memory copy */
    }
  }
  async clear() {
    this.memory = null
    if (this.store) await del(KEY, this.store)
  }
}

/**
 * Server sync (Phase 6). Local-first: the local copy is always written; the server receives
 * the snapshot and merges it record by record (last write wins on `updatedAt`).
 */
export class ApiAdapter implements StorageAdapter {
  readonly name = 'api'
  constructor(
    private baseUrl: string,
    private getToken: () => string | null,
    private local: StorageAdapter = new LocalAdapter(),
  ) {}

  private headers() {
    const token = this.getToken()
    return { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }
  }
  async load() {
    const local = await this.local.load()
    try {
      const res = await fetch(`${this.baseUrl}/sync`, { headers: this.headers() })
      if (!res.ok) return local
      const remote = migrate((await res.json()) as UserData)
      return local ? mergeUserData(local, remote) : remote
    } catch {
      return local
    }
  }
  async save(data: UserData) {
    await this.local.save(data)
    try {
      await fetch(`${this.baseUrl}/sync`, {
        method: 'PUT',
        headers: this.headers(),
        body: JSON.stringify(data),
      })
    } catch {
      /* offline: the next save retries with the full snapshot */
    }
  }
  async clear() {
    await this.local.clear()
  }
}

export function migrate(data: Partial<UserData>): UserData {
  return { ...emptyUserData(), ...data, version: 1 }
}

type Stamped = { updatedAt?: number; createdAt?: number; lastAt?: number; last?: number }
const stamp = (v: Stamped) => v.updatedAt ?? v.lastAt ?? v.last ?? v.createdAt ?? 0

function mergeRecord<T extends Stamped>(a: Record<string, T>, b: Record<string, T>) {
  const out: Record<string, T> = { ...a }
  for (const [k, v] of Object.entries(b)) {
    const cur = out[k]
    if (!cur || stamp(v) >= stamp(cur)) out[k] = v
  }
  return out
}

/** Record-level merge of two snapshots. Exported for tests and for the backend contract. */
export function mergeUserData(a: UserData, b: UserData): UserData {
  const byId = <T extends { id: string }>(x: T[], y: T[]) => [
    ...new Map([...x, ...y].map((i) => [i.id, i])).values(),
  ]
  const activity: Record<string, number> = { ...a.activity }
  for (const [d, n] of Object.entries(b.activity)) activity[d] = Math.max(activity[d] ?? 0, n)
  const achievements: Record<string, number> = { ...a.achievements }
  for (const [k, t] of Object.entries(b.achievements)) achievements[k] = Math.min(achievements[k] ?? t, t)
  return {
    version: 1,
    lessons: mergeRecord(a.lessons, b.lessons),
    bookmarks: mergeRecord(a.bookmarks, b.bookmarks),
    highlights: mergeRecord(a.highlights, b.highlights),
    labs: mergeRecord(a.labs, b.labs),
    simulators: mergeRecord(a.simulators, b.simulators),
    cards: mergeRecord(a.cards, b.cards),
    quizzes: byId(a.quizzes, b.quizzes),
    mocks: byId(a.mocks, b.mocks),
    activity,
    achievements,
  }
}
