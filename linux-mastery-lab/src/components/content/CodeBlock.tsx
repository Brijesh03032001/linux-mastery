import { useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import { WindowFrame } from '@/components/ui/window'
import { cn } from '@/lib/utils'

const SHELL = new Set(['', 'bash', 'sh', 'shell', 'console', 'zsh'])

/**
 * A copyable code block. Shell code is shown as a small terminal window (Tango colours, as on a Linux
 * Mint desktop); prompts ("$ ") are styled and are not copied.
 */
export function CodeBlock({
  code,
  lang,
  className,
  actions,
}: {
  code: string
  lang: string
  className?: string
  /** Extra controls for the title bar, after Copy (for example "Run in playground") */
  actions?: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  const lines = code.split('\n')
  const isShell = SHELL.has(lang)
  const copy = async () => {
    const text = lines
      .filter((l) => !isShell || !lines.some((x) => /^\$ /.test(x)) || /^\$ /.test(l))
      .map((l) => l.replace(/^\$ /, ''))
      .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <WindowFrame
      dark
      className={cn('not-prose', className)}
      title={isShell ? 'Terminal' : lang || 'Text'}
      leading={
        <>
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-[#d9dcd6]/80 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={copied ? 'Copied' : isShell ? 'Copy the commands' : 'Copy'}
          >
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          {actions}
        </>
      }
    >
      <pre className="overflow-x-auto px-4 py-3 text-[0.86rem] leading-relaxed text-term-ink" tabIndex={0}>
        <code>
          {lines.map((l, i) => {
            const prompt = /^\$ /.test(l)
            const comment = /^\s*#/.test(l) && isShell
            return (
              <span key={i} className="block min-h-[1.2em]">
                {prompt ? (
                  <>
                    <span className="select-none font-semibold text-[#8ae234]">$ </span>
                    <span className="text-[#f3f4f1]">{l.slice(2)}</span>
                  </>
                ) : (
                  <span className={comment ? 'text-[#9aa09a]' : undefined}>{l}</span>
                )}
              </span>
            )
          })}
        </code>
      </pre>
    </WindowFrame>
  )
}
