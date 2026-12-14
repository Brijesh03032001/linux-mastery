import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Dialog } from 'radix-ui'
import {
  BookOpen,
  Cpu,
  FileText,
  FlaskConical,
  Gauge,
  Info,
  LayoutGrid,
  Mic,
  NotebookPen,
  Rocket,
  Search,
  SquareTerminal,
  Terminal,
} from 'lucide-react'
import { manifest, lessonsOf, lessonUrl, loadCommandIndex } from '@/content'
import type { CommandEntry } from '@/content/types'
import { simulators } from '@/simulators/registry'
import { labs } from '@/labs/registry'
import { cn } from '@/lib/utils'

interface Item {
  title: string
  subtitle?: string
  to: string
}
interface Category {
  id: string
  label: string
  Icon: typeof BookOpen
  items: Item[]
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function useCategories(commands: CommandEntry[]): Category[] {
  return useMemo(() => {
    const cmdCategories = [...new Set(commands.map((c) => c.category))]
    return [
      {
        id: 'start',
        label: 'Start here',
        Icon: Rocket,
        items: [
          {
            title: 'Your first lesson',
            subtitle: 'The kernel and the shell',
            to: lessonUrl(manifest.lessons[0]!),
          },
          { title: 'The command library', subtitle: 'Every command, explained', to: '/commands' },
          { title: 'Terminal playground', subtitle: 'Type real commands safely', to: '/playground' },
          { title: 'All cheat sheets', subtitle: 'Print-ready references', to: '/cheatsheets' },
          {
            title: 'Your first lab',
            subtitle: 'A guided task in the shell',
            to: labs[0] ? `/labs/${labs[0].id}` : '/labs',
          },
          { title: 'Practice for interviews', subtitle: 'Mocks, flashcards, quizzes', to: '/practice' },
        ],
      },
      {
        id: 'lessons',
        label: 'Lessons',
        Icon: BookOpen,
        items: manifest.modules.flatMap((m) =>
          lessonsOf(m).map((l) => ({ title: `${l.number} ${l.title}`, subtitle: m.title, to: lessonUrl(l) })),
        ),
      },
      {
        id: 'commands',
        label: 'Commands',
        Icon: Terminal,
        items: [
          { title: 'All commands', subtitle: `${commands.length || 'Every'} command pages`, to: '/commands' },
          ...commands.map((c) => ({ title: c.name, subtitle: c.summary, to: `/commands/${c.name}` })),
        ],
      },
      {
        id: 'cheatsheets',
        label: 'Cheat sheets',
        Icon: FileText,
        items: [
          { title: 'All cheat sheets', subtitle: 'Commands and topics', to: '/cheatsheets' },
          ...cmdCategories.map((c) => ({
            title: c,
            subtitle: 'Command cheat sheet',
            to: `/cheatsheets/cmd-${slug(c)}`,
          })),
          {
            title: 'Master cheat sheet',
            subtitle: 'Every interview topic on one page',
            to: '/cheatsheets/master',
          },
          { title: 'Commands cheat sheet', subtitle: 'The long reference', to: '/cheatsheets/commands' },
        ],
      },
      {
        id: 'simulators',
        label: 'Simulators',
        Icon: Cpu,
        items: simulators.map((s) => ({ title: s.title, subtitle: s.summary, to: `/simulators/${s.id}` })),
      },
      {
        id: 'labs',
        label: 'Labs',
        Icon: FlaskConical,
        items: labs.map((l) => ({
          title: l.title,
          subtitle: `${l.kind === 'incident' ? 'Incident' : 'Lab'} · ${l.minutes} min`,
          to: `/labs/${l.id}`,
        })),
      },
      {
        id: 'practice',
        label: 'Practice',
        Icon: Mic,
        items: [
          { title: 'Practice hub', subtitle: 'Everything to rehearse', to: '/practice' },
          {
            title: 'Mock interview: full run',
            subtitle: 'The 20 real questions, timed',
            to: '/practice/mock/full-run',
          },
          { title: 'Rapid-fire round', subtitle: 'Ten seconds a question', to: '/practice/mock/rapid-fire' },
          {
            title: 'Follow-up drill',
            subtitle: 'Chains of deeper questions',
            to: '/practice/mock/follow-up-drill',
          },
          { title: 'Flashcards', subtitle: 'Spaced repetition', to: '/practice/flashcards' },
          { title: 'Quizzes', subtitle: 'Quick multiple choice', to: '/practice/quiz' },
        ],
      },
      {
        id: 'you',
        label: 'You',
        Icon: Gauge,
        items: [
          { title: 'Your progress', subtitle: 'Streaks and achievements', to: '/dashboard' },
          { title: 'Notes and bookmarks', subtitle: 'Your highlights', to: '/notes' },
          { title: 'Guides and case studies', subtitle: 'Roadmap and scenarios', to: '/guides' },
          { title: 'About this site', subtitle: 'What is simulated, privacy', to: '/about' },
        ],
      },
    ]
  }, [commands])
}

/**
 * The site menu, modelled on the Linux Mint menu: categories on the left, their entries on the right,
 * and a search box that filters everything at once.
 */
export function MintMenu() {
  const [open, setOpen] = useState(false)
  const [commands, setCommands] = useState<CommandEntry[]>([])
  const [active, setActive] = useState('start')
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const categories = useCategories(commands)

  useEffect(() => {
    if (open && !commands.length) void loadCommandIndex().then(setCommands)
    if (!open) setQ('')
  }, [open, commands.length])

  const query = q.trim().toLowerCase()
  const shown: Item[] = query
    ? categories
        .flatMap((c) =>
          c.items.map((i) => ({ ...i, subtitle: i.subtitle ? `${c.label} · ${i.subtitle}` : c.label })),
        )
        .filter(
          (i) => i.title.toLowerCase().includes(query) || (i.subtitle ?? '').toLowerCase().includes(query),
        )
        .filter((i, idx, arr) => arr.findIndex((x) => x.to === i.to) === idx)
        .slice(0, 40)
    : (categories.find((c) => c.id === active)?.items ?? [])

  const close = () => setOpen(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] px-3 text-sm font-semibold transition-colors',
            open ? 'bg-accent-fill text-accent-ink' : 'text-ink hover:bg-surface-2',
          )}
          aria-label="Menu: everything on the site"
        >
          <LayoutGrid className="size-4" aria-hidden />
          <span className="hidden sm:inline">Menu</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25" />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            input.current?.focus()
          }}
          aria-describedby={undefined}
          className="fixed right-2 top-[68px] z-50 w-[min(880px,calc(100vw-1rem))] overflow-hidden rounded-[var(--radius-tile)] border border-line bg-surface shadow-[var(--shadow-lg)] data-[state=open]:animate-[rise-in_160ms_ease-out] md:right-[max(1rem,calc((100vw-1240px)/2+2rem))]"
        >
          <Dialog.Title className="sr-only">Menu</Dialog.Title>
          <div className="border-b border-line bg-surface-2 p-3">
            <label className="flex items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 focus-within:border-[var(--brand)]">
              <Search className="size-4 text-ink-faint" aria-hidden />
              <span className="sr-only">Filter the menu</span>
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Type to find a lesson, command, simulator or lab…"
                className="h-10 w-full bg-transparent text-[0.95rem] text-ink outline-none placeholder:text-ink-faint"
              />
            </label>
          </div>
          <div className="grid max-h-[min(70vh,560px)] grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)]">
            {!query && (
              <nav
                aria-label="Menu categories"
                className="border-b border-line p-2 sm:border-b-0 sm:border-r"
              >
                <ul className="flex gap-1 overflow-x-auto sm:grid sm:overflow-visible">
                  {categories.map(({ id, label, Icon }) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setActive(id)}
                        onMouseEnter={() => setActive(id)}
                        onFocus={() => setActive(id)}
                        aria-pressed={active === id}
                        className={cn(
                          'flex w-full items-center gap-2.5 whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-left text-sm transition-colors',
                          active === id
                            ? 'bg-accent-fill font-semibold text-accent-ink'
                            : 'text-ink hover:bg-surface-2',
                        )}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden />
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <div className={cn('min-h-0 overflow-y-auto p-2', query && 'sm:col-span-2')}>
              {shown.length === 0 ? (
                <p className="px-3 py-10 text-center text-sm text-ink-muted">Nothing matches “{q}”.</p>
              ) : (
                <ul className="grid gap-0.5 md:grid-cols-2" aria-live="polite">
                  {shown.map((i) => (
                    <li key={i.to + i.title}>
                      <Link
                        to={i.to}
                        onClick={close}
                        className="flex min-h-12 flex-col justify-center rounded-[var(--radius-control)] px-3 py-1.5 hover:bg-accent-soft focus-visible:bg-accent-soft"
                      >
                        <span className="truncate text-sm font-medium text-ink">{i.title}</span>
                        {i.subtitle && (
                          <span className="line-clamp-1 text-xs text-ink-muted">{i.subtitle}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1 border-t border-line bg-surface-2 px-3 py-2 text-sm">
            {[
              { to: '/dashboard', label: 'Progress', Icon: Gauge },
              { to: '/notes', label: 'Notes', Icon: NotebookPen },
              { to: '/playground', label: 'Playground', Icon: SquareTerminal },
              { to: '/about', label: 'About', Icon: Info },
            ].map(({ to, label, Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={close}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
              >
                <Icon className="size-4" aria-hidden /> {label}
              </Link>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
