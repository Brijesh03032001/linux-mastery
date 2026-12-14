import { useMemo, useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, CircleAlert, CircleMinus, Scale, TriangleAlert, X } from 'lucide-react'
import { meta } from './meta'
import {
  COMPATIBILITY,
  DEFAULT_SCENARIO,
  DISCLAIMER,
  evaluateAll,
  FAMILIES,
  LESSON_SCENARIOS,
  LICENCES,
  licenceById,
  ONE_SENTENCE,
  type Closed,
  type Fit,
  type Scenario,
  type Use,
  type Verdict,
} from './model'
import { LiveRegion, SimulatorFrame, useCalmMotion } from '../kit'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

const CLOSED: Record<Closed | 'none', { icon: IconType; text: string; tone: string }> = {
  none: { icon: CircleMinus, text: 'Nothing triggered', tone: 'text-ink-muted' },
  yes: { icon: Check, text: 'Your code can stay closed', tone: 'text-success' },
  'yes-if': { icon: CircleAlert, text: 'Closed, on a condition', tone: 'text-info' },
  hard: { icon: TriangleAlert, text: 'Hard to keep closed', tone: 'text-accent' },
  no: { icon: X, text: 'Must be released under it', tone: 'text-danger' },
}

const statusOf = (v: Verdict): Closed | 'none' => (v.triggered ? v.ownCode : 'none')

const FIT_TEXT: Record<Fit, string> = {
  meets: 'Yes',
  partly: 'Partly',
  no: 'No',
  unknown: 'Not covered in the lesson',
}

export default function LicenceChooserSimulator() {
  const [s, setS] = useState<Scenario>(LESSON_SCENARIOS[0]!.scenario)
  const [presetId, setPresetId] = useState<string | null>(LESSON_SCENARIOS[0]!.id)
  const verdicts = useMemo(() => evaluateAll(s), [s])
  const preset = LESSON_SCENARIOS.find((p) => p.id === presetId) ?? null

  const update = (patch: Partial<Scenario>) => {
    setS((cur) => ({ ...cur, ...patch }))
    setPresetId(null)
  }
  const applyPreset = (id: string) => {
    const p = LESSON_SCENARIOS.find((x) => x.id === id)!
    setS(p.scenario)
    setPresetId(id)
  }

  const triggered = verdicts.filter((v) => v.triggered)
  const announce = triggered.length
    ? `Triggered: ${triggered.map((v) => `${licenceById.get(v.licence)!.name}, ${v.headline}`).join('; ')}. Nothing triggered for ${
        verdicts
          .filter((v) => !v.triggered)
          .map((v) => licenceById.get(v.licence)!.name)
          .join(', ') || 'none'
      }.`
    : 'Nothing is triggered for any licence in this scenario.'

  return (
    <SimulatorFrame
      meta={meta}
      simplifications={[
        'This is educational, not legal advice. It restates Lesson 9.1 for interviews; a real product needs a legal review.',
        'Licence versions are simplified: LGPL and AGPL are treated as one licence each, and MIT and BSD as one family.',
        'What counts as a derivative or combined work is debated, especially for linking. The model follows the positions Lesson 9.1 states.',
        'The lesson also mentions the MPL (file-level copyleft: changes to MPL files must be shared). It is not modelled here.',
        'Trademarks, contributor licence agreements, dual licensing and source-available licences are mentioned in the lesson but not modelled.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-muted">Lesson scenarios</span>
            {LESSON_SCENARIOS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                aria-pressed={presetId === p.id}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs transition-colors',
                  presetId === p.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <fieldset className="grid min-w-0 content-start gap-3 rounded-lg border border-line p-3">
              <legend className="px-1 text-sm text-ink">What you do with the code</legend>
              <Switch
                label="You distribute it"
                description="Give or sell copies, or ship it inside a product"
                checked={s.distribute}
                onChange={(v) => update({ distribute: v })}
              />
              <Switch
                label="You modify its code"
                description="Change the licensed code itself"
                checked={s.modify}
                onChange={(v) => update({ modify: v })}
              />
              <Switch
                label="You run it as a network service"
                description="Other people use it over the network (SaaS)"
                checked={s.network}
                onChange={(v) => update({ network: v })}
              />
              <div className="grid gap-1.5">
                <span className="text-sm text-ink">How your own code uses it</span>
                <Segmented<Use>
                  size="sm"
                  label="How your own code uses it"
                  value={s.use}
                  onChange={(v) => update({ use: v })}
                  options={[
                    { value: 'separate', label: 'Separate program' },
                    { value: 'dynamic', label: 'Dynamic link' },
                    { value: 'static', label: 'Static link or copy in' },
                  ]}
                />
              </div>
            </fieldset>
            <fieldset className="grid min-w-0 content-start gap-3 rounded-lg border border-line p-3">
              <legend className="px-1 text-sm text-ink">What you need from the licence</legend>
              <Switch
                label="An explicit patent grant"
                description="Protection from contributors’ patent claims"
                checked={s.wantPatent}
                onChange={(v) => update({ wantPatent: v })}
              />
              <Switch
                label="Derivatives must stay open"
                description="You are choosing a licence for your own project"
                checked={s.wantOpen}
                onChange={(v) => update({ wantOpen: v })}
              />
              <button
                type="button"
                onClick={() => {
                  setS(DEFAULT_SCENARIO)
                  setPresetId(null)
                }}
                className="justify-self-start text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline"
              >
                Reset the scenario
              </button>
            </fieldset>
          </div>
        </div>
      }
      aside={
        <div className="grid gap-5">
          <div>
            <p className="eyebrow mb-2">The one-sentence answer</p>
            <p className="font-display text-lg leading-snug">{ONE_SENTENCE}</p>
          </div>
          <div>
            <p className="eyebrow mb-1.5">The trigger</p>
            <p className="text-ink-muted">
              Copyleft obligations arise on <span className="text-ink">distribution</span>, not private use.
              The AGPL is also triggered by <span className="text-ink">network use</span> of your modified
              version.
            </p>
          </div>
          <div className="min-h-24">
            <p className="eyebrow mb-1.5">{preset ? 'Lesson 9.1, section 8' : 'Your scenario'}</p>
            <p className="text-ink-muted">
              {preset
                ? preset.lesson
                : `${s.distribute ? 'You distribute it' : 'You do not distribute it'}, ${s.modify ? 'modify it' : 'do not modify it'}, and your code ${
                    {
                      separate: 'runs it as a separate program',
                      dynamic: 'dynamically links to it',
                      static: 'statically links it or copies its code in',
                    }[s.use]
                  }${s.network ? '. It runs as a network service' : ''}.`}
            </p>
          </div>
          <div className="rounded-md border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink-muted">
            <p className="mb-1 font-medium text-ink">Common misconceptions</p>
            All of these licences allow commercial use. GPL software can be sold: what you cannot do is stop
            recipients having the source and the same freedoms. And using GPL software as a tool does not make
            your own software GPL.
          </div>
          <div className="text-xs leading-relaxed text-ink-muted">
            <p className="mb-1 font-medium text-ink">GPLv2 or GPLv3?</p>
            GPLv3 adds patent protection, addresses tivoization and is compatible with Apache 2.0. The Linux
            kernel stays GPLv2.
          </div>
        </div>
      }
    >
      <LiveRegion message={announce} />
      <div className="grid gap-8">
        <p
          role="note"
          className="flex items-start gap-2.5 rounded-lg border border-info/40 bg-info-soft px-3 py-2.5 text-sm text-ink"
        >
          <Scale className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
          <span>
            <span className="font-semibold">Educational, not legal advice.</span>{' '}
            {DISCLAIMER.replace('Educational, not legal advice. ', '')}
          </span>
        </p>
        <Spectrum verdicts={verdicts} />
        <section aria-labelledby="lc-cards" className="grid gap-3">
          <h2 id="lc-cards" className="font-display text-lg font-semibold">
            What each licence asks of you
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {verdicts.map((v) => (
              <LicenceCard key={v.licence} v={v} focus={preset?.focus.includes(v.licence) ?? false} />
            ))}
          </div>
        </section>
        <Compatibility />
      </div>
    </SimulatorFrame>
  )
}

// ---------------------------------------------------------------------------------------------

function Spectrum({ verdicts }: { verdicts: Verdict[] }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">The licence spectrum</span>
        <span className="text-xs text-ink-muted">
          From permissive to network copyleft: more conditions to the right.
        </span>
      </figcaption>
      <div
        aria-hidden
        className="mb-2 h-1 rounded-full bg-linear-to-r from-success/50 via-accent/50 to-danger/50"
      />
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {FAMILIES.map((f) => (
          <li key={f.id} className="rounded-lg border border-line p-3">
            <p className="text-sm font-semibold text-ink">{f.title}</p>
            <p className="mt-0.5 min-h-10 text-xs text-ink-muted">{f.rule}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {LICENCES.filter((l) => l.family === f.id).map((l) => {
                const v = verdicts.find((x) => x.licence === l.id)!
                const st = CLOSED[statusOf(v)]
                const Icon = st.icon
                return (
                  <li
                    key={l.id}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-xs text-ink"
                  >
                    <Icon className={cn('size-3.5', st.tone)} aria-hidden />
                    {l.name}
                    <span className="sr-only">: {st.text}</span>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-label="Legend">
        {(Object.keys(CLOSED) as (Closed | 'none')[]).map((k) => {
          const Icon = CLOSED[k].icon
          return (
            <li key={k} className="inline-flex items-center gap-1">
              <Icon className={cn('size-3.5', CLOSED[k].tone)} aria-hidden />
              {CLOSED[k].text}
            </li>
          )
        })}
      </ul>
    </figure>
  )
}

const TRIGGER_TEXT: Record<Verdict['trigger'], string> = {
  none: 'Not triggered',
  distribution: 'Triggered by distribution',
  network: 'Triggered by network use',
  both: 'Triggered by distribution and network use',
}

function LicenceCard({ v, focus }: { v: Verdict; focus: boolean }) {
  const calm = useCalmMotion()
  const L = licenceById.get(v.licence)!
  const st = CLOSED[statusOf(v)]
  const Icon = st.icon
  const family = FAMILIES.find((f) => f.id === L.family)!
  return (
    <article
      aria-labelledby={`lc-${v.licence}`}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border p-4 transition-[border-color,box-shadow] duration-200',
        focus ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-line',
      )}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`lc-${v.licence}`} className="font-display text-xl font-semibold">
          {L.name}
        </h3>
        <span className="font-mono text-[0.68rem] uppercase tracking-wider text-ink-faint">
          {family.title}
        </span>
      </header>
      <div className="min-h-14">
        <p className={cn('flex items-start gap-1.5 font-medium', st.tone)}>
          <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
          {v.headline}
        </p>
        <p className="mt-0.5 text-xs text-ink-faint">
          {TRIGGER_TEXT[v.trigger]}
          {focus && <span className="ml-1 text-accent">· the lesson’s example</span>}
        </p>
      </div>
      <div>
        <p className="mb-1 text-[0.68rem] font-medium uppercase tracking-wider text-ink-faint">Obligations</p>
        <ul className="grid gap-1 text-sm">
          <AnimatePresence initial={false}>
            {v.obligations.length === 0 && (
              <motion.li
                key="none"
                className="text-ink-muted"
                initial={calm ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: calm ? 0 : 0.18 }}
              >
                None in this scenario.
              </motion.li>
            )}
            {v.obligations.map((o) => (
              <motion.li
                key={o.id}
                className="flex items-start gap-2 text-ink"
                initial={calm ? false : { opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0 }}
                transition={{ duration: calm ? 0 : 0.2 }}
              >
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                {o.text}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
      <div className="rounded-md bg-surface-2 px-2.5 py-2 text-xs">
        <span className="font-medium text-ink">Your own code: </span>
        <span className="text-ink-muted">{v.ownCodeNote}</span>
      </div>
      {v.notes.length > 0 && (
        <ul className="grid gap-1 text-xs text-ink-muted">
          {v.notes.map((n) => (
            <li key={n} className="flex items-start gap-1.5">
              <CircleAlert className="mt-0.5 size-3 shrink-0 text-info" aria-hidden />
              {n}
            </li>
          ))}
        </ul>
      )}
      {(v.patentFit || v.openFit) && (
        <dl className="grid gap-1.5 border-t border-line pt-2 text-xs">
          {v.patentFit && <FitRow label="Explicit patent grant" fit={v.patentFit} note={L.patentNote} />}
          {v.openFit && <FitRow label="Keeps derivatives open" fit={v.openFit} note={family.rule} />}
        </dl>
      )}
      {L.examples && <p className="mt-auto text-xs text-ink-faint">Examples: {L.examples}</p>}
    </article>
  )
}

function FitRow({ label, fit, note }: { label: string; fit: Fit; note: string }) {
  const icon = fit === 'meets' ? Check : fit === 'partly' ? CircleAlert : fit === 'no' ? X : CircleMinus
  const tone =
    fit === 'meets'
      ? 'text-success'
      : fit === 'partly'
        ? 'text-info'
        : fit === 'no'
          ? 'text-danger'
          : 'text-ink-muted'
  const Icon = icon
  return (
    <div>
      <dt className="inline text-ink">{label}: </dt>
      <dd className={cn('inline-flex items-center gap-1 font-medium', tone)}>
        <Icon className="size-3.5" aria-hidden />
        {FIT_TEXT[fit]}
      </dd>
      <dd className="text-ink-muted">{note}</dd>
    </div>
  )
}

function Compatibility() {
  return (
    <section aria-labelledby="lc-compat" className="grid gap-3">
      <div>
        <h2 id="lc-compat" className="font-display text-lg font-semibold">
          Mixing licences
        </h2>
        <p className="text-xs text-ink-muted">
          Lesson 9.1, section 6. Only the combinations the lesson states.
        </p>
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {COMPATIBILITY.map((c) => (
          <li
            key={c.from + c.into}
            className={cn(
              'flex items-start gap-2.5 rounded-lg border p-3 text-sm',
              c.ok ? 'border-success/30' : 'border-danger/30',
            )}
          >
            {c.ok ? (
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            ) : (
              <X className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
            )}
            <span>
              <span className="text-ink">
                {c.from} into {c.into}:
              </span>{' '}
              <span className="sr-only">{c.ok ? 'yes.' : 'no.'} </span>
              <span className="text-ink-muted">{c.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
