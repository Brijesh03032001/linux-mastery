import { Accordion } from 'radix-ui'
import { ChevronDown } from 'lucide-react'
import type { QAItem } from '@/content/types'
import { Inlines } from './Inlines'
import { Blocks } from './Blocks'

/** Follow-up questions as an accordion: try to answer before opening. */
export function QA({ items }: { items: QAItem[] }) {
  return (
    <Accordion.Root
      type="multiple"
      className="not-prose divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface"
    >
      {items.map((it) => (
        <Accordion.Item key={it.id} value={it.id}>
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-surface-2">
              <span className="mt-0.5 font-mono text-xs text-accent">Q</span>
              <span className="flex-1 font-medium text-ink">
                <Inlines c={it.q} />
              </span>
              <ChevronDown
                className="mt-1 size-4 shrink-0 text-ink-faint transition-transform duration-200 group-data-[state=open]:rotate-180"
                aria-hidden
              />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="overflow-hidden px-5 pb-4 pl-11 text-[0.97rem] leading-relaxed text-ink-muted data-[state=open]:animate-[rise-in_200ms_ease-out] [&>*+*]:mt-2">
            <Blocks blocks={it.a} compact />
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  )
}
