import { lazy, Suspense, useEffect } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router'
import { motion, MotionConfig, AnimatePresence } from 'motion/react'
import { Search, NotebookPen, SquareTerminal } from 'lucide-react'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'
import { MintMenu } from './MintMenu'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { usePalette, usePaletteHotkeys } from '@/components/search/palette-store'
import { AchievementToaster } from './AchievementToaster'
import { cn } from '@/lib/utils'

const CommandPalette = lazy(() => import('@/components/search/CommandPalette'))

const NAV = [
  { to: '/learn', label: 'Lessons' },
  { to: '/commands', label: 'Commands' },
  { to: '/cheatsheets', label: 'Cheat sheets' },
  { to: '/simulators', label: 'Simulators' },
  { to: '/labs', label: 'Labs' },
  { to: '/practice', label: 'Practice' },
]

function useScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
}

export function Layout() {
  const location = useLocation()
  // Capture this route's element. During the exit animation the outgoing container must keep showing
  // the old page; a plain <Outlet /> would render the new page in it too, mounting every page twice.
  const outlet = useOutlet()
  const openPalette = usePalette((s) => s.setOpen)
  const paletteLoaded = usePalette((s) => s.loaded)
  usePaletteHotkeys()
  useScrollToTop()

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-accent-fill focus:px-3 focus:py-2 focus:text-accent-ink"
      >
        Skip to content
      </a>
      {/* A flat title bar, like the header bars of a Linux Mint desktop */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 shadow-[0_1px_3px_rgb(0_0_0/0.05)] backdrop-blur supports-[backdrop-filter]:bg-surface/85">
        <div className="container-page flex h-[60px] items-center gap-3 lg:gap-5">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-[var(--radius-control)] px-3 py-2 text-[0.92rem] font-medium transition-colors',
                    isActive ? 'text-ink' : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {n.label}
                    {isActive && (
                      <motion.span
                        layoutId="nav-underline"
                        className="absolute inset-x-2.5 -bottom-[11px] h-[3px] rounded-t-full bg-[var(--brand)]"
                        aria-hidden
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => openPalette(true)}
              className="hidden h-9 items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface-2 pl-3 pr-1.5 text-sm text-ink-muted transition-colors hover:text-ink md:flex"
            >
              <Search className="size-4" aria-hidden />
              <span className="pr-4">
                Search<span className="sr-only"> lessons, commands, simulators and labs</span>
              </span>
              <span className="flex gap-0.5" aria-hidden>
                <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
                <Kbd>K</Kbd>
              </span>
            </button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Search"
              onClick={() => openPalette(true)}
            >
              <Search />
            </Button>
            <Button variant="ghost" size="icon" asChild>
              <NavLink to="/playground" aria-label="Terminal playground" title="Terminal playground">
                <SquareTerminal />
              </NavLink>
            </Button>
            <Button variant="ghost" size="icon" asChild>
              <NavLink to="/notes" aria-label="Notes and bookmarks">
                <NotebookPen />
              </NavLink>
            </Button>
            <ThemeToggle />
            <MintMenu />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="min-h-[100dvh] outline-none">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="mt-24 border-t border-line bg-surface">
        <div className="container-page grid gap-8 py-12 text-sm text-ink-muted md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm">
              Learn Linux the way a good teacher would show you: clear lessons, every command explained,
              animated simulators and hands-on labs. Every terminal and simulator here is a simulation, and
              says so.
            </p>
          </div>
          <FooterCol
            title="Learn"
            links={[
              ['/learn', 'Lessons'],
              ['/commands', 'Command library'],
              ['/cheatsheets', 'Cheat sheets'],
              ['/guides', 'Guides and case studies'],
            ]}
          />
          <FooterCol
            title="Do"
            links={[
              ['/playground', 'Terminal playground'],
              ['/simulators', 'Simulators'],
              ['/labs', 'Labs'],
              ['/practice', 'Interview practice'],
            ]}
          />
          <FooterCol
            title="You"
            links={[
              ['/dashboard', 'Progress'],
              ['/notes', 'Notes and bookmarks'],
              ['/about', 'About and privacy'],
            ]}
          />
        </div>
      </footer>

      {paletteLoaded && (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      )}
      <AchievementToaster />
    </MotionConfig>
  )
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-ink">{title}</h2>
      <ul className="grid gap-2">
        {links.map(([to, label]) => (
          <li key={to}>
            <NavLink to={to} className="hover:text-ink hover:underline">
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
