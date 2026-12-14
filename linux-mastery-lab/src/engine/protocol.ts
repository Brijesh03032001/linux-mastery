// Typed message protocol between the lab page (main thread) and the engine worker.
// Everything that crosses the boundary is plain, structured-clone-safe data.

/** What the prompt should show. The terminal renders it like Ubuntu's default coloured PS1. */
export interface PromptInfo {
  user: string
  host: string
  /** Working directory with the home directory abbreviated to ~ */
  cwd: string
  root: boolean
}

export interface CheckResult {
  id: string
  label: string
  pass: boolean
}

/** Side effects the terminal or page should perform after a command. */
export type RunAction = { type: 'clear' } | { type: 'open'; path: string }

export interface RunResult {
  /** Output with ANSI colours and \n line breaks (the terminal converts to \r\n). */
  output: string
  exitCode: number
  prompt: PromptInfo
  checks: CheckResult[]
  actions: RunAction[]
}

export interface Completion {
  /** The new line after completion */
  line: string
  /** Cursor position in the new line */
  cursor: number
  /** When the completion is ambiguous, the candidates to list (bash shows them on a second Tab) */
  candidates: string[]
}

export interface DirEntry {
  name: string
  path: string
  type: 'file' | 'dir' | 'symlink' | 'other'
  size: number
  /** Symlink target, if any */
  target?: string
}

export type FileRead =
  { ok: true; content: string; path: string; writable: boolean } | { ok: false; error: string }
export type FileWrite = { ok: true; checks: CheckResult[]; note?: string } | { ok: false; error: string }
export type DirList = { ok: true; entries: DirEntry[] } | { ok: false; error: string }

export interface LoadResult {
  /** Banner printed when the terminal opens (login message) */
  banner: string
  prompt: PromptInfo
  checks: CheckResult[]
  /** Home directory of the lab user, root of the Files panel */
  home: string
}

/** Requests from the page to the worker. Each carries an id echoed in the reply. */
export type EngineRequest =
  | { id: number; type: 'load'; labId: string }
  /** Start the free playground machine (src/features/playground/machine.ts) instead of a lab */
  | { id: number; type: 'playground' }
  | { id: number; type: 'reset' }
  | { id: number; type: 'run'; line: string }
  | { id: number; type: 'complete'; line: string; cursor: number }
  | { id: number; type: 'resize'; cols: number }
  | { id: number; type: 'readFile'; path: string }
  | { id: number; type: 'writeFile'; path: string; content: string }
  | { id: number; type: 'listDir'; path: string }
  | { id: number; type: 'checks' }

export interface ResponseMap {
  load: LoadResult
  playground: LoadResult
  reset: LoadResult
  run: RunResult
  complete: Completion
  resize: null
  readFile: FileRead
  writeFile: FileWrite
  listDir: DirList
  checks: CheckResult[]
}

export type EngineResponse =
  { id: number; ok: true; result: ResponseMap[keyof ResponseMap] } | { id: number; ok: false; error: string }
