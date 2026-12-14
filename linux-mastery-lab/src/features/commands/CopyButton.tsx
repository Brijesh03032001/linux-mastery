import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { announce, copyText } from './announce'

/**
 * Copies `text` and confirms with a tick and a screen-reader announcement. `label` names what is
 * copied ("chmod u+x deploy.sh"); icon-only by default, with visible text when `showText` is set.
 */
export function CopyButton({
  text,
  label,
  className,
  showText = false,
  size = 'icon-sm',
}: {
  text: string
  label: string
  className?: string
  showText?: boolean
  size?: 'icon-sm' | 'sm'
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const onClick = async () => {
    const ok = await copyText(text)
    announce(ok ? `Copied: ${label}` : 'Copying is blocked here. Select the text and copy it instead.')
    if (!ok) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1400)
  }
  return (
    <Button
      variant="ghost"
      size={showText ? 'sm' : size}
      onClick={() => void onClick()}
      aria-label={`Copy ${label}`}
      title={copied ? 'Copied' : 'Copy'}
      className={cn(
        'shrink-0 text-ink-faint hover:text-ink print:hidden',
        size === 'icon-sm' && !showText && 'h-7 w-7 [&_svg]:size-3.5',
        copied && 'text-success hover:text-success',
        className,
      )}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {showText && <span>{copied ? 'Copied' : 'Copy'}</span>}
    </Button>
  )
}
