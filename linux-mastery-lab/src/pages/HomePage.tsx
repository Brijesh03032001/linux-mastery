import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Check,
  Cpu,
  FileText,
  Flame,
  FlaskConical,
  FolderTree,
  MemoryStick,
  Mic,
  Network,
  Package,
  Scale,
  Search,
  ServerCog,
  ShieldCheck,
  SquareTerminal,
  Terminal,
  Workflow,
} from 'lucide-react'
import { manifest, lessonsById, lessonsOf, lessonUrl } from '@/content'
import { simulators } from '@/simulators/registry'
import { labs } from '@/labs/registry'
import { useProgress, streaks } from '@/store/progress'
import { usePageMeta } from '@/lib/hooks'
import { Button } from '@/components/ui/button'
import { SimulatedBadge } from '@/components/ui/badge'
import { WindowFrame } from '@/components/ui/window'
import { Wallpaper } from '@/components/layout/PageHeader'
import { LogoMark } from '@/components/layout/Logo'
import { RevealOnScroll } from '@/components/layout/Reveal'
import { cn } from '@/lib/utils'

const MODULE_ICONS = [
  Terminal,
  MemoryStick,
  Workflow,
  FolderTree,
  Package,
  ServerCog,
  Network,
  Boxes,
  Scale,
  ShieldCheck,
]
const ESSENTIALS = [
  'ls',
  'cd',
  'pwd',
  'cp',
  'mv',
  'rm',
  'mkdir',
  'cat',
  'less',
  'grep',
  'find',
  'chmod',
  'sudo',
  'ps',
  'kill',
  'systemctl',
  'journalctl',
  'df',
  'du',
  'ssh',
  'tar',
  'apt',
]

export function HomePage() {
  usePageMeta(
    '',
    'Learn Linux properly: lessons written like a teacher explaining at your side, every command explained with examples, printable cheat sheets, simulators and a practice terminal in your browser.',
  )
  const lessons = useProgress((s) => s.lessons)
  const firstLesson = manifest.lessons[0]
  const resume = useMemo(() => {
    const open = Object.entries(lessons)
      .filter(([, p]) => !p.completedAt)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)[0]
    return open ? lessonsById.get(open[0]) : undefined
  }, [lessons])
  const startUrl = resume ? lessonUrl(resume) : firstLesson ? lessonUrl(firstLesson) : '/learn'

  return (
    <>
      <Hero startUrl={startUrl} resumeTitle={resume?.title} />
      <FirstSteps />
      <CommandSpotlight />
      <LearningPath />
      <LearnByDoing />
    </>
  )
}

/* ---------------- hero: a Linux Mint style desktop ---------------- */

function Hero({ startUrl, resumeTitle }: { startUrl: string; resumeTitle?: string }) {
  // Under reduced motion the hero is simply there: no fade or rise.
  const calm = useReducedMotion()
  const enter = (delay: number) =>
    calm
      ? { initial: false as const }
      : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay } }
  return (
    <section className="relative overflow-hidden border-b border-line bg-surface">
      <Wallpaper strong />
      <div className="container-page relative grid items-center gap-12 pb-10 pt-14 md:pt-20 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <motion.p
            {...enter(0)}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-muted shadow-[var(--shadow)]"
          >
            <span className="size-2 rounded-full bg-[var(--brand)]" aria-hidden />
            Free, runs in your browser, nothing to install
          </motion.p>
          <motion.h1
            {...enter(0.04)}
            className="mt-6 text-[2.5rem] font-bold leading-[1.06] tracking-tight text-ink sm:text-[3.2rem] xl:text-[3.5rem]"
          >
            Learn Linux properly,
            <br />
            <span className="text-accent">one clear step at a time.</span>
          </motion.h1>
          <motion.p {...enter(0.08)} className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">
            {manifest.counts.lessons} lessons written the way a good professor explains,{' '}
            {manifest.counts.commands} commands taken apart with real examples, cheat sheets you can print,{' '}
            {simulators.length} animated simulators and a practice terminal. Start from zero; finish ready for
            real work and interviews.
          </motion.p>
          <motion.div {...enter(0.12)} className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild variant="primary" size="lg">
              <Link to={startUrl}>
                {resumeTitle ? `Continue: ${resumeTitle}` : 'Start learning'} <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link to="/playground">
                <SquareTerminal /> Open the terminal
              </Link>
            </Button>
          </motion.div>
        </div>
        <TypingTerminal />
      </div>
      <div className="container-page relative pb-8">
        <DesktopPanel />
      </div>
    </section>
  )
}

/** A bottom panel like the Cinnamon taskbar on Linux Mint: quick launchers that really work. */
function DesktopPanel() {
  const activity = useProgress((s) => s.activity)
  const st = streaks(activity)
  const items = [
    { to: '/learn', label: 'Lessons', Icon: BookOpen },
    { to: '/commands', label: 'Commands', Icon: Terminal },
    { to: '/cheatsheets', label: 'Cheat sheets', Icon: FileText },
    { to: '/playground', label: 'Terminal', Icon: SquareTerminal },
    { to: '/simulators', label: 'Simulators', Icon: Cpu },
    { to: '/labs', label: 'Labs', Icon: FlaskConical },
    { to: '/practice', label: 'Practice', Icon: Mic },
  ]
  return (
    <nav
      aria-label="Quick launch"
      className="flex items-center gap-1 overflow-x-auto rounded-[var(--radius-tile)] border border-line bg-surface/90 p-1.5 shadow-[var(--shadow-lg)] backdrop-blur"
    >
      <span className="mr-1 hidden sm:block">
        <LogoMark className="size-9" />
      </span>
      {items.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          className="group flex shrink-0 items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-accent-soft hover:text-ink"
        >
          <Icon className="size-[18px] text-accent" aria-hidden />
          {label}
        </Link>
      ))}
      <Link
        to="/dashboard"
        className="ml-auto flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-2 text-sm text-ink-muted hover:bg-surface-2 hover:text-ink"
      >
        <Flame className="size-4 text-accent" aria-hidden />
        <span>
          {st.current} day streak<span className="sr-only">. Open your progress</span>
        </span>
      </Link>
    </nav>
  )
}

// The script is "Ana" from case study 2: the outputs are exactly what bash prints.
const SCRIPT: { cmd: string; out: string[] }[] = [
  { cmd: 'cat fo.sh', out: ['#!/bin/bash', 'echo hello'] },
  { cmd: './fo.sh', out: ['bash: ./fo.sh: Permission denied'] },
  { cmd: 'chmod u+x fo.sh', out: [] },
  { cmd: './fo.sh', out: ['hello'] },
]

function TypingTerminal() {
  const calm = useReducedMotion()
  const total = SCRIPT.reduce((n, s) => n + s.cmd.length + 1, 0)
  const [chars, setChars] = useState(calm ? total : 0)

  useEffect(() => {
    if (calm) {
      setChars(total)
      return
    }
    if (chars >= total) {
      const t = setTimeout(() => setChars(0), 5200)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setChars((c) => c + 1), chars === 0 ? 700 : 55 + ((chars * 37) % 50))
    return () => clearTimeout(t)
  }, [chars, calm, total])

  let budget = chars
  const lines: { kind: 'cmd' | 'out'; text: string; caret?: boolean }[] = []
  for (const s of SCRIPT) {
    if (budget <= 0) {
      lines.push({ kind: 'cmd', text: '', caret: true })
      break
    }
    const typed = s.cmd.slice(0, budget)
    budget -= s.cmd.length + 1
    const done = budget >= 0
    lines.push({ kind: 'cmd', text: typed, caret: !done })
    if (!done) break
    for (const o of s.out) lines.push({ kind: 'out', text: o })
  }
  if (chars >= total) lines.push({ kind: 'cmd', text: '', caret: true })

  return (
    <motion.div
      initial={calm ? false : { opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.15, type: 'spring', stiffness: 200, damping: 26 }}
    >
      <WindowFrame
        dark
        title="ana@mint: ~"
        trailing={<SimulatedBadge />}
        className="shadow-[var(--shadow-lg)]"
      >
        <pre
          className="min-h-[15.5rem] px-5 py-4 font-mono text-[0.92rem] leading-7 text-term-ink"
          aria-label="Simulated terminal: making a script executable with chmod"
        >
          {lines.map((l, i) => (
            <div key={i}>
              {l.kind === 'cmd' ? (
                <>
                  <span className="font-bold text-[#8ae234]">ana@mint</span>
                  <span className="text-[#d9dcd6]">:</span>
                  <span className="font-bold text-[#729fcf]">~</span>
                  <span className="text-[#d9dcd6]">$ </span>
                  {l.text}
                  {l.caret && (
                    <span className="ml-px inline-block h-[1.1em] w-[0.55em] translate-y-[3px] animate-[blink_1s_steps(1)_infinite] bg-[#d9dcd6]" />
                  )}
                </>
              ) : (
                <span className={l.text.includes('denied') ? 'text-[#f2777a]' : 'text-[#d9dcd6]'}>
                  {l.text}
                </span>
              )}
            </div>
          ))}
        </pre>
        <style>{`@keyframes blink{50%{opacity:0}}`}</style>
      </WindowFrame>
    </motion.div>
  )
}

/* ---------------- first steps, like Linux Mint's Welcome Screen ---------------- */

function FirstSteps() {
  const s = useProgress()
  const firstLesson = manifest.lessons[0]
  const steps = [
    {
      title: 'Read your first lesson',
      text: 'What the kernel is, what the shell is, and how a command really runs.',
      to: firstLesson ? lessonUrl(firstLesson) : '/learn',
      done: Object.values(s.lessons).some((l) => l.completedAt),
      Icon: BookOpen,
    },
    {
      title: 'Learn the commands you will use every day',
      text: 'Start with ls, cd, cp, mv, grep and find: what each does, with real examples.',
      to: '/commands',
      done: false,
      Icon: Terminal,
    },
    {
      title: 'Type them in the terminal',
      text: 'A practice shell in your browser. Nothing you type can break a real machine.',
      to: '/playground',
      done: false,
      Icon: SquareTerminal,
    },
    {
      title: 'Watch the kernel at work',
      text: 'Step through page faults, permissions and links in animated simulators.',
      to: '/simulators/demand-paging',
      done: Object.keys(s.simulators).length > 0,
      Icon: Cpu,
    },
    {
      title: 'Solve your first lab',
      text: 'A real task with checks that verify what you did, not what you typed.',
      to: labs[0] ? `/labs/${labs[0].id}` : '/labs',
      done: Object.values(s.labs).some((l) => l.completedAt),
      Icon: FlaskConical,
    },
    {
      title: 'Explain it out loud',
      text: 'Rehearse a 30-second answer, then test yourself with flashcards.',
      to: '/practice',
      done: s.mocks.length > 0,
      Icon: Mic,
    },
  ]
  const done = steps.filter((x) => x.done).length
  return (
    <section className="container-page py-16" aria-labelledby="steps-title">
      <div className="card overflow-hidden">
        <div className="grid md:grid-cols-[280px_minmax(0,1fr)]">
          <div className="relative overflow-hidden border-b border-line bg-surface-2 p-7 md:border-b-0 md:border-r">
            <LogoMark className="size-12" />
            <h2 id="steps-title" className="mt-5 text-2xl font-bold tracking-tight">
              Your first steps
            </h2>
            <p className="mt-2 text-ink-muted">
              New to Linux? Follow these six steps in order. Each one builds on the last.
            </p>
            <div className="mt-6">
              <div className="flex justify-between text-sm text-ink-muted">
                <span>Progress</span>
                <span>
                  {done} of {steps.length}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <div
                  className="h-full rounded-full bg-[var(--brand)] transition-[width] duration-300"
                  style={{ width: `${(done / steps.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
          <ol className="divide-y divide-line">
            {steps.map((step, i) => (
              <li key={step.title}>
                <Link
                  to={step.to}
                  className="group flex items-center gap-4 px-6 py-4 transition-colors hover:bg-accent-soft"
                >
                  <span
                    className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-full border text-sm font-bold',
                      step.done
                        ? 'border-transparent bg-accent-fill text-accent-ink'
                        : 'border-line-strong text-ink-muted',
                    )}
                  >
                    {step.done ? <Check className="size-5" aria-label="Done" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{step.title}</span>
                    <span className="block text-sm text-ink-muted">{step.text}</span>
                  </span>
                  <step.Icon className="hidden size-5 shrink-0 text-ink-faint sm:block" aria-hidden />
                  <ArrowRight
                    className="size-4 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

/* ---------------- commands ---------------- */

function CommandSpotlight() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = q.trim()
    navigate(v ? `/commands?q=${encodeURIComponent(v)}` : '/commands')
  }
  return (
    <section className="border-y border-line bg-surface py-16" aria-labelledby="cmd-title">
      <div className="container-page grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
        <RevealOnScroll>
          <p className="text-sm font-semibold text-accent">The command library</p>
          <h2 id="cmd-title" className="mt-2 text-3xl font-bold tracking-tight md:text-[2.4rem]">
            Every command, explained like a teacher would.
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-muted">
            For each command: what it is for, how to think about it, the options you will really use, worked
            examples with their output, and the mistakes everyone makes once. Then try it in the terminal.
          </p>
          <form onSubmit={submit} className="mt-6 flex max-w-xl gap-2" role="search">
            <label className="flex flex-1 items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 focus-within:border-[var(--brand)]">
              <Search className="size-4 text-ink-faint" aria-hidden />
              <span className="sr-only">Find a command</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="What do you want to do? e.g. find a file"
                className="h-11 w-full bg-transparent text-ink outline-none placeholder:text-ink-faint"
              />
            </label>
            <Button type="submit" variant="primary" size="lg">
              Search
            </Button>
          </form>
          <p className="mt-4 text-sm text-ink-muted">
            Or keep everything on one page with the{' '}
            <Link to="/cheatsheets" className="font-medium text-accent underline underline-offset-2">
              cheat sheets
            </Link>
            .
          </p>
        </RevealOnScroll>
        <RevealOnScroll delay={0.05}>
          <p className="mb-3 text-sm font-semibold text-ink-muted">The commands to learn first</p>
          <ul className="flex flex-wrap gap-2">
            {ESSENTIALS.map((c) => (
              <li key={c}>
                <Link
                  to={`/commands/${c}`}
                  className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-line bg-surface-2 px-3.5 font-mono text-[0.95rem] text-ink transition-colors hover:border-[var(--brand)] hover:bg-accent-soft"
                >
                  {c}
                </Link>
              </li>
            ))}
          </ul>
          <WindowFrame title="Cheat sheet: finding things" className="mt-6">
            <table className="w-full text-sm">
              <caption className="sr-only">Example rows from the cheat sheet</caption>
              <tbody className="divide-y divide-line">
                {[
                  ['Find files by name', "find . -name '*.log'"],
                  ['Search inside files', "grep -rn 'error' /var/log"],
                  ['Count matching lines', "grep -c 'error' app.log"],
                  ['Show the biggest folders', 'du -sh * | sort -h'],
                ].map(([task, cmd]) => (
                  <tr key={cmd}>
                    <td className="px-4 py-2.5 text-ink-muted">{task}</td>
                    <td className="px-4 py-2.5 font-mono text-ink">{cmd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </WindowFrame>
        </RevealOnScroll>
      </div>
    </section>
  )
}

/* ---------------- learning path ---------------- */

function LearningPath() {
  const progress = useProgress((s) => s.lessons)
  return (
    <section className="container-page py-16" aria-labelledby="path-title">
      <RevealOnScroll>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-accent">The learning path</p>
            <h2 id="path-title" className="mt-2 text-3xl font-bold tracking-tight md:text-[2.4rem]">
              Ten modules, from the kernel to the cloud.
            </h2>
          </div>
          <Link
            to="/learn"
            className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
          >
            See every lesson <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </RevealOnScroll>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {manifest.modules.map((m, i) => {
          const ls = lessonsOf(m)
          const done = ls.filter((l) => progress[l.id]?.completedAt).length
          const Icon = MODULE_ICONS[i] ?? BookOpen
          return (
            <motion.li
              key={m.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ delay: 0.03 * i }}
            >
              <Link
                to={`/learn#module-${m.id}`}
                className="card group flex h-full flex-col p-4 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)]"
              >
                <span className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-[10px] bg-accent-soft text-accent">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-ink-faint">
                    {String(m.number).padStart(2, '0')}
                  </span>
                </span>
                <span className="mt-3 font-semibold leading-snug text-ink group-hover:text-accent">
                  {m.title}
                </span>
                <span className="mt-auto pt-3 text-xs text-ink-muted">
                  {done}/{ls.length} lessons
                </span>
                <span className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-[var(--brand)]"
                    style={{ width: `${ls.length ? (done / ls.length) * 100 : 0}%` }}
                  />
                </span>
              </Link>
            </motion.li>
          )
        })}
      </ol>
    </section>
  )
}

/* ---------------- learn by doing ---------------- */

function LearnByDoing() {
  const cards = [
    {
      to: '/simulators',
      Icon: Cpu,
      eyebrow: `${simulators.length} simulators`,
      title: 'See what the kernel is doing',
      text: 'Step through demand paging, page replacement, permission checks, links, systemd states and real-time latency.',
    },
    {
      to: '/labs',
      Icon: FlaskConical,
      eyebrow: `${labs.length} labs`,
      title: 'Fix real problems in a safe shell',
      text: `${labs.filter((l) => l.kind === 'incident').length} of them are incidents from real case studies: a script that will not run, a service that will not start, SSH that will not connect.`,
    },
    {
      to: '/practice',
      Icon: Mic,
      eyebrow: `${manifest.counts.flashcards} flashcards`,
      title: 'Make it stick',
      text: 'Spaced-repetition flashcards, quizzes and timed mock interviews with the real scoring checklist.',
    },
  ]
  return (
    <section className="container-page pb-8" aria-label="Learn by doing">
      <ul className="grid gap-4 md:grid-cols-3">
        {cards.map(({ to, Icon, eyebrow, title, text }, i) => (
          <motion.li
            key={to}
            className="h-full"
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ delay: i * 0.05 }}
          >
            <Link
              to={to}
              className="card group flex h-full flex-col p-6 transition-colors hover:border-[var(--brand)]"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-accent">
                <Icon className="size-[18px]" aria-hidden /> {eyebrow}
              </span>
              <span className="mt-3 text-xl font-bold tracking-tight text-ink">{title}</span>
              <span className="mt-2 text-ink-muted">{text}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-medium text-accent">
                Open{' '}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
    </section>
  )
}
