import { Link } from 'react-router'
import { Play } from 'lucide-react'
import type { Block } from '@/content/types'
import { inlineToText } from '@/content'
import { Blocks } from '@/components/content/Blocks'
import { CodeBlock } from '@/components/content/CodeBlock'
import { playgroundHref, runnableCommands } from '@/features/playground/commands'

/**
 * A command page's body. Blocks render as everywhere else; each code block whose commands the
 * simulated shell can run gets a "Run in playground" link that opens /playground with them queued.
 */
export function CommandBody({ blocks, name }: { blocks: Block[]; name: string }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.t === 'code' ? (
          <RunnableCode key={i} code={b.v} lang={b.lang} from={name} />
        ) : (
          <Blocks key={i} blocks={[b]} />
        ),
      )}
    </>
  )
}

function RunnableCode({ code, lang, from }: { code: string; lang: string; from: string }) {
  const cmds = runnableCommands(code, lang)
  if (!cmds) return <CodeBlock code={code} lang={lang} />
  const what = cmds.length === 1 ? cmds[0] : `${cmds.length} commands, starting with ${cmds[0]}`
  return (
    <CodeBlock
      code={code}
      lang={lang}
      actions={
        <Link
          to={playgroundHref(cmds, from)}
          aria-label={`Run in playground: ${what}`}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-[#8ae234] no-underline transition-colors hover:bg-white/10"
        >
          <Play aria-hidden className="size-3.5" /> Run in playground
        </Link>
      }
    />
  )
}

export interface OutlineEntry {
  id: string
  text: string
  depth: number
}

/** "On this page": every h2, plus the h3 example titles under "Examples". */
export function commandOutline(blocks: Block[]): OutlineEntry[] {
  const out: OutlineEntry[] = []
  let inExamples = false
  for (const b of blocks) {
    if (b.t !== 'heading') continue
    const text = inlineToText(b.c).trim()
    if (b.depth === 2) {
      inExamples = /^examples?$/i.test(text)
      out.push({ id: b.id, text, depth: 2 })
    } else if (b.depth === 3 && inExamples) out.push({ id: b.id, text, depth: 3 })
  }
  return out
}
