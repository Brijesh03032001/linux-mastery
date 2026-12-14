import { Link } from 'react-router'
import { manifest } from '@/content'
import { simulators } from '@/simulators/registry'
import { labs } from '@/labs/registry'
import { usePageMeta } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/PageHeader'
import { SimulatedBadge } from '@/components/ui/badge'
import { useProgress } from '@/store/progress'
import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { SIM_DIFFERENCES } from '@/engine/differences'

export default function AboutPage() {
  usePageMeta(
    'About',
    'How Linux Mastery Lab is built, what is simulated, how accuracy is checked, and where your data lives.',
  )
  const reset = useProgress((s) => s.resetAll)
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <PageHeader eyebrow="About" title="How this lab is built" />
      <div className="container-page py-14">
        <div className="prose-lab mx-auto max-w-[72ch]">
          <h2>Where the content comes from</h2>
          <p>
            Every lesson, interview answer, cheat sheet, case study and mock interview on this site is
            generated at build time from the course folder. Nothing is copied by hand. Today that is{' '}
            {manifest.counts.lessons} lessons, {manifest.counts.guides} guides, {manifest.counts.diagrams}{' '}
            diagrams and {manifest.counts.flashcards} review cards.
          </p>

          <h2>What is simulated</h2>
          <p>
            <SimulatedBadge /> marks anything that is not a real system. The {simulators.length} simulators
            are simplified models built to show one idea clearly. Each one lists what it leaves out. The
            terminal in the {labs.length} labs is a simulated shell written in TypeScript. It runs entirely in
            your browser, in a Web Worker, and it never executes real code. It models a filesystem with
            inodes, owners, permissions and links, a process table, and a small part of systemd. The lab page
            has a panel listing how it differs from real Linux.
          </p>

          <h3>What the simulated shell does differently</h3>
          <ul>
            {SIM_DIFFERENCES.map((d) => (
              <li key={d.topic}>
                <strong>{d.topic}.</strong> {d.text}
              </li>
            ))}
          </ul>

          <h2>How accuracy is checked</h2>
          <ul>
            <li>
              Commands and their output follow GNU coreutils, bash, systemd and OpenSSH behaviour as
              documented in their manual pages.
            </li>
            <li>Error messages in the simulated shell use the exact wording of bash and coreutils.</li>
            <li>
              Every lab has an automated test that replays its reference solution and checks that common wrong
              attempts fail.
            </li>
            <li>
              Simulator logic (page replacement, permission checks, link counts, unit states) has unit tests.
            </li>
          </ul>

          <h2>Your data</h2>
          <p>
            Progress, streaks, bookmarks, highlights, notes and review schedules are stored only in this
            browser, in IndexedDB. Nothing is uploaded and there are no analytics or third-party requests.
            Fonts are served from this site. Clearing your browser data erases your progress; export your
            notes from the <Link to="/notes">Notes</Link> page first.
          </p>
        </div>
        <div className="mx-auto mt-10 max-w-[72ch]">
          <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-medium">Reset all progress</p>
              <p className="text-sm text-ink-muted">
                Removes lessons read, labs, cards, notes and streaks from this browser.
              </p>
            </div>
            {confirm ? (
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setConfirm(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={async () => {
                    await reset()
                    setConfirm(false)
                  }}
                >
                  Yes, erase everything
                </Button>
              </div>
            ) : (
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Reset…
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
