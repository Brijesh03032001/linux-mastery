import { loadCommandIndex } from '@/content'
import type { CommandEntry } from '@/content/types'
import { useAsync } from '@/lib/hooks'

/** The command index (one lazy JSON chunk, shared by every page that asks for it). */
export function useCommandIndex(): { index: CommandEntry[] | undefined; loading: boolean; error: unknown } {
  const { data, loading, error } = useAsync(() => loadCommandIndex(), [])
  return { index: data, loading, error }
}
