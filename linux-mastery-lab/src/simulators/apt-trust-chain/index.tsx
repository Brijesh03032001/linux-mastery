import { Fragment, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Check, KeyRound, Lock, Minus, PackageCheck, RotateCcw, X } from 'lucide-react'
import { meta } from './meta'
import {
  ARCHIVE_KEY,
  CHECKSUM_LABEL,
  DEB_HEAD,
  dpkgDirect,
  FLIP_AT,
  hex,
  LISTS,
  OTHER_KEY,
  PACKAGE,
  pristineRepo,
  SCENARIOS,
  SIGNATURE_LABEL,
  SOURCES_LINE,
  tamper,
  TAMPERS,
  verify,
  type Link,
  type LinkState,
  type Repo,
  type Tamper,
} from './model'
import { LiveRegion, SimulatorFrame, useCalmMotion } from '../kit'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

type NodeId = 'key' | 'inrelease' | 'packages' | 'deb' | 'dpkg'

const NODES: { id: NodeId; title: string; path: (r: Repo) => string; what: string }[] = [
  {
    id: 'key',
    title: 'Trusted key',
    path: (r) =>
      r.keyring === 'missing'
        ? `${ARCHIVE_KEY.file} (missing)`
        : r.keyring === 'other'
          ? OTHER_KEY.file
          : ARCHIVE_KEY.file,
    what: 'The public key that signed-by names for this repository.',
  },
  {
    id: 'inrelease',
    title: 'InRelease',
    path: () => LISTS.inRelease,
    what: 'The Release file with an inline signature.',
  },
  {
    id: 'packages',
    title: 'Packages',
    path: () => LISTS.packages,
    what: 'The index: one entry per package, with its checksum.',
  },
  {
    id: 'deb',
    title: `${PACKAGE}_1.4.2-1_amd64.deb`,
    path: () => LISTS.deb,
    what: 'The package itself, downloaded by apt install.',
  },
  {
    id: 'dpkg',
    title: 'dpkg',
    path: () => '/var/lib/dpkg/status',
    what: 'Unpacks the files, runs maintainer scripts as root, records the state.',
  },
]

/** Which file to show after each change: the one that was edited. */
const SHOW_AFTER: Record<Tamper, NodeId> = {
  'flip-deb': 'deb',
  'flip-packages': 'packages',
  'flip-inrelease': 'inrelease',
  'rewrite-deb-sum': 'packages',
  'rewrite-packages-sum': 'inrelease',
  'remove-key': 'key',
  'other-key': 'key',
}

export default function AptTrustChainSimulator() {
  const [repo, setRepo] = useState<Repo>(pristineRepo)
  const [scenario, setScenario] = useState<string | null>('clean')
  const [selected, setSelected] = useState<NodeId>('inrelease')
  const [direct, setDirect] = useState(false)
  const v = verify(repo)
  const d = dpkgDirect(repo)

  const apply = (t: Tamper) => {
    setRepo((r) => tamper(r, t))
    setScenario(null)
    setSelected(SHOW_AFTER[t])
  }
  const choose = (id: string) => {
    const s = SCENARIOS.find((x) => x.id === id)!
    setScenario(id)
    setRepo(s.steps.reduce((r, t) => tamper(r, t), pristineRepo()))
  }
  const restore = () => {
    setRepo(pristineRepo())
    setScenario('clean')
  }
  const forged = (t: Tamper) => repo.edits.includes(t)

  const announce = `${v.update} ${v.install}${direct ? ` If you ran dpkg -i yourself: ${d.message}` : ''}`

  return (
    <SimulatorFrame
      meta={meta}
      simplifications={[
        `Checksums and signatures are simulated (${CHECKSUM_LABEL.toLowerCase()}). Real repositories list SHA256 sums and sign InRelease with GPG.`,
        'apt’s error messages are described in words, apart from NO_PUBKEY and “Unable to locate package”, which the lesson names.',
        'Real repositories list several Packages files (per component and architecture, often compressed). One is shown.',
        'The scenario starts with no earlier index for this repository. If an older, verified index were already on disk, apt would keep using it rather than the rejected one.',
        'Older repositories publish Release plus a detached Release.gpg instead of InRelease; the chain is the same.',
        'Sizes in Packages and InRelease are illustrative.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-muted">Scenarios</span>
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={scenario === s.id}
                onClick={() => choose(s.id)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs transition-colors',
                  scenario === s.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <TamperGroup
              title="Change a file"
              ids={['flip-deb', 'flip-packages', 'flip-inrelease']}
              onApply={apply}
            />
            <TamperGroup
              title="Attacker covers tracks"
              ids={['rewrite-deb-sum', 'rewrite-packages-sum']}
              onApply={apply}
              active={forged}
            >
              <Button
                size="sm"
                variant="outline"
                disabled
                title="Needs the archive’s private key"
                className="justify-start"
              >
                <Lock aria-hidden /> Re-sign InRelease (needs the private key)
              </Button>
            </TamperGroup>
            <TamperGroup
              title="Keys"
              ids={['remove-key', 'other-key']}
              onApply={apply}
              active={(t) => (t === 'remove-key' ? repo.keyring === 'missing' : repo.keyring === 'other')}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button size="sm" variant="ghost" onClick={restore}>
              <RotateCcw aria-hidden /> Restore the repository
            </Button>
            <Switch
              className="min-w-64"
              label="Install with dpkg -i instead"
              description="as if you downloaded the file yourself"
              checked={direct}
              onChange={setDirect}
            />
          </div>
        </div>
      }
      aside={<Aside repo={repo} scenario={scenario} broken={v.broken} />}
    >
      <LiveRegion message={announce} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Chain repo={repo} links={v.links} selected={selected} onSelect={setSelected} direct={direct} />
        <div className="grid content-start gap-4">
          <FileViewer repo={repo} node={selected} />
          <AptOutput
            update={v.update}
            install={v.install}
            updateOk={v.updateOk}
            installed={v.installed}
            direct={direct ? d : null}
          />
        </div>
      </div>
    </SimulatorFrame>
  )
}

function TamperGroup({
  title,
  ids,
  onApply,
  active,
  children,
}: {
  title: string
  ids: Tamper[]
  onApply(t: Tamper): void
  active?: (t: Tamper) => boolean
  children?: ReactNode
}) {
  return (
    <fieldset className="grid content-start gap-1.5 rounded-lg border border-line p-2.5">
      <legend className="px-1 text-xs text-ink-muted">{title}</legend>
      {ids.map((id) => {
        const t = TAMPERS.find((x) => x.id === id)!
        const on = active?.(id) ?? false
        return (
          <Button
            key={id}
            size="sm"
            variant={t.group === 'flip' ? 'secondary' : t.group === 'key' ? 'danger' : 'outline'}
            onClick={() => onApply(id)}
            aria-pressed={active ? on : undefined}
            className={cn(
              'h-auto min-h-8 justify-start whitespace-normal py-1.5 text-left',
              on && 'ring-1 ring-accent',
            )}
          >
            {t.label}
          </Button>
        )
      })}
      {children}
    </fieldset>
  )
}

const LINK_STYLE: Record<LinkState, { Icon: typeof Check; cls: string; line: string; text: string }> = {
  ok: {
    Icon: Check,
    cls: 'border-success/50 bg-success-soft text-success rounded-full',
    line: 'border-success',
    text: 'holds',
  },
  broken: {
    Icon: X,
    cls: 'border-danger/60 bg-danger-soft text-danger rounded-[4px]',
    line: 'border-danger border-dashed',
    text: 'broken',
  },
  unchecked: {
    Icon: Minus,
    cls: 'border-line text-ink-muted rounded-full border-dashed',
    line: 'border-line-strong border-dotted',
    text: 'not checked',
  },
}

function Chain({
  repo,
  links,
  selected,
  onSelect,
  direct,
}: {
  repo: Repo
  links: Link[]
  selected: NodeId
  onSelect(n: NodeId): void
  direct: boolean
}) {
  const calm = useCalmMotion()
  const stamp = `${repo.edits.join(',')}|${repo.keyring}`
  return (
    <div>
      <p className="eyebrow mb-3">The chain (select a file to inspect it)</p>
      <ol className="grid" aria-label="apt trust chain">
        {NODES.map((n, i) => {
          const link = links[i]
          const nodeBroken =
            (i > 0 && links[i - 1]!.state === 'broken') || (n.id === 'key' && repo.keyring !== 'right')
          const reached = n.id === 'dpkg' ? links[3]!.state === 'ok' : true
          return (
            <Fragment key={n.id}>
              <li>
                <button
                  type="button"
                  aria-pressed={selected === n.id}
                  onClick={() => onSelect(n.id)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors duration-150',
                    selected === n.id
                      ? 'border-accent bg-accent-soft'
                      : 'border-line bg-surface-2 hover:border-line-strong',
                    nodeBroken && selected !== n.id && 'border-danger/50',
                  )}
                >
                  <NodeIcon id={n.id} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-sm text-ink">{n.title}</span>
                      {n.id === 'dpkg' && (
                        <span className={cn('text-xs', reached ? 'text-success' : 'text-ink-muted')}>
                          {reached ? 'installs it' : 'never called'}
                        </span>
                      )}
                      {n.id === 'key' && repo.keyring !== 'right' && (
                        <span className="text-xs text-danger">
                          {repo.keyring === 'missing' ? 'missing' : 'wrong key'}
                        </span>
                      )}
                    </span>
                    <span
                      className="block truncate font-mono text-[0.7rem] text-ink-muted"
                      title={n.path(repo)}
                    >
                      {n.path(repo)}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-muted">{n.what}</span>
                  </span>
                </button>
              </li>
              {link && (
                <li
                  aria-label={`${link.from} ${link.label} ${link.to}: ${LINK_STYLE[link.state].text}. ${link.message}`}
                >
                  <motion.div
                    key={`${stamp}-${link.id}`}
                    initial={calm ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, delay: calm ? 0 : i * 0.12 }}
                    className="flex gap-3 py-1 pl-[1.15rem]"
                    aria-hidden
                  >
                    <span className={cn('w-0 shrink-0 border-l-2', LINK_STYLE[link.state].line)} />
                    <span className="flex min-w-0 flex-1 items-start gap-2 py-1.5">
                      <span
                        className={cn(
                          'inline-flex size-5 shrink-0 items-center justify-center border',
                          LINK_STYLE[link.state].cls,
                        )}
                      >
                        {(() => {
                          const I = LINK_STYLE[link.state].Icon
                          return <I className="size-3" />
                        })()}
                      </span>
                      <span className="min-w-0 text-xs">
                        <span className="text-ink">
                          {link.label} <span className="text-ink-muted">· {LINK_STYLE[link.state].text}</span>
                        </span>
                        {link.expected && link.computed && link.state !== 'unchecked' && (
                          <span className="mt-0.5 block font-mono text-[0.68rem] text-ink-muted">
                            listed {link.expected} · computed{' '}
                            <span
                              className={link.expected === link.computed ? 'text-success' : 'text-danger'}
                            >
                              {link.computed}
                            </span>
                          </span>
                        )}
                        {link.state !== 'ok' && (
                          <span className="mt-0.5 block text-ink-muted">{link.message}</span>
                        )}
                      </span>
                    </span>
                  </motion.div>
                </li>
              )}
            </Fragment>
          )
        })}
      </ol>
      {direct && (
        <p className="mt-3 rounded-md border border-danger/40 bg-danger-soft p-2.5 text-xs text-ink">
          With <span className="font-mono">dpkg -i</span> none of these links is checked. Debian and Ubuntu
          packages are verified through the signed index, not one by one.
        </p>
      )}
    </div>
  )
}

function NodeIcon({ id }: { id: NodeId }) {
  const cls = 'mt-0.5 size-4 shrink-0 text-ink-muted'
  if (id === 'key') return <KeyRound className={cls} aria-hidden />
  if (id === 'dpkg') return <PackageCheck className={cls} aria-hidden />
  return (
    <span className="mt-0.5 inline-block size-4 shrink-0 rounded-sm border border-line-strong" aria-hidden />
  )
}

/** Lines of `now` that differ from `was`. */
function changedLines(now: string, was: string): Set<number> {
  const a = now.split('\n')
  const b = was.split('\n')
  return new Set(a.map((l, i) => (l !== b[i] ? i : -1)).filter((i) => i >= 0))
}

function FileViewer({ repo, node }: { repo: Repo; node: NodeId }) {
  const clean = pristineRepo()
  const n = NODES.find((x) => x.id === node)!
  let body: ReactNode
  if (node === 'key') {
    body = (
      <div className="grid gap-2 text-sm">
        <p className="font-mono text-xs text-term-ink">{SOURCES_LINE}</p>
        <p className="text-term-ink/80">
          {repo.keyring === 'right'
            ? `${ARCHIVE_KEY.file} holds the archive’s public key (${ARCHIVE_KEY.id}). apt trusts it for this repository only.`
            : repo.keyring === 'missing'
              ? `${ARCHIVE_KEY.file} is gone. apt has nothing to check the signature with.`
              : `signed-by now names ${OTHER_KEY.file}, which holds a different repository’s key (${OTHER_KEY.id}).`}
        </p>
        <p className="text-xs text-term-ink/70">
          The old apt-key add put keys in one global keyring that could vouch for any repository. signed-by
          ties a key file to one repository.
        </p>
      </div>
    )
  } else if (node === 'inrelease') {
    const changed = changedLines(repo.release, clean.release)
    body = (
      <Lines
        lines={[
          '-----BEGIN PGP SIGNED MESSAGE-----',
          '',
          ...repo.release.split('\n'),
          '-----BEGIN PGP SIGNATURE-----',
          `(${SIGNATURE_LABEL.toLowerCase()}) ${repo.signature}`,
          '-----END PGP SIGNATURE-----',
        ]}
        changed={new Set([...changed].map((i) => i + 2))}
        dim={new Set([0, 1, repo.release.split('\n').length + 2, repo.release.split('\n').length + 4])}
      />
    )
  } else if (node === 'packages') {
    body = <Lines lines={repo.packages.split('\n')} changed={changedLines(repo.packages, clean.packages)} />
  } else if (node === 'deb') {
    body = (
      <div className="grid gap-2">
        <p className="text-xs text-term-ink/70">
          First 16 bytes (hex). A .deb is an ar archive, so it starts with “!&lt;arch&gt;”.
        </p>
        <p className="flex flex-wrap gap-x-1.5 gap-y-1 font-mono text-sm">
          {repo.deb.map((b, i) => (
            <span
              key={i}
              className={cn('rounded px-0.5', b !== DEB_HEAD[i] && 'bg-danger text-bg')}
              title={b !== DEB_HEAD[i] ? `byte ${i} changed from ${DEB_HEAD[i]!.toString(16)}` : undefined}
            >
              {b.toString(16).padStart(2, '0')}
            </span>
          ))}
          <span className="text-term-ink/70">…</span>
        </p>
        <p className="sr-only">Bytes: {hex(repo.deb)}</p>
        <p className="font-mono text-xs text-term-ink/70">
          {repo.deb[FLIP_AT.deb] !== DEB_HEAD[FLIP_AT.deb]
            ? `Byte ${FLIP_AT.deb} was flipped.`
            : 'Unchanged.'}
        </p>
      </div>
    )
  } else {
    body = (
      <p className="text-sm text-term-ink/80">
        dpkg is the low-level installer: it unpacks one .deb, runs its maintainer scripts (preinst, postinst)
        as root and records the package in /var/lib/dpkg/status. It does not fetch dependencies or check the
        repository’s signatures: apt did that before calling it.
      </p>
    )
  }
  return (
    <div>
      <p className="eyebrow mb-2">
        Inside: <span className="font-mono normal-case tracking-normal text-ink">{n.title}</span>
      </p>
      <div
        tabIndex={0}
        role="region"
        aria-label={`Contents of ${n.title}`}
        className="min-h-[15rem] overflow-x-auto rounded-md bg-term-bg p-3 text-term-ink"
      >
        {body}
      </div>
      <p className="mt-1.5 text-xs text-ink-muted">{CHECKSUM_LABEL}. Highlighted: what changed.</p>
    </div>
  )
}

function Lines({ lines, changed, dim }: { lines: string[]; changed: Set<number>; dim?: Set<number> }) {
  return (
    <pre className="font-mono text-[0.78rem] leading-relaxed">
      {lines.map((l, i) => (
        <span
          key={i}
          className={cn(
            'block whitespace-pre',
            changed.has(i) && 'bg-danger/25 text-term-ink',
            dim?.has(i) && 'text-term-ink/70',
          )}
        >
          {l || ' '}
          {changed.has(i) && <span className="sr-only"> (changed)</span>}
        </span>
      ))}
    </pre>
  )
}

function AptOutput({
  update,
  install,
  updateOk,
  installed,
  direct,
}: {
  update: string
  install: string
  updateOk: boolean
  installed: boolean
  direct: ReturnType<typeof dpkgDirect> | null
}) {
  return (
    <div className="grid gap-2">
      <p className="eyebrow">What apt does (described)</p>
      <div className="grid gap-2 text-sm">
        <Outcome ok={updateOk} cmd="sudo apt update" text={update} />
        <Outcome ok={installed} cmd={`sudo apt install ${PACKAGE}`} text={install} />
        {direct && (
          <Outcome
            ok={!direct.tampered}
            warn={direct.tampered}
            cmd={`sudo dpkg -i ${PACKAGE}_1.4.2-1_amd64.deb`}
            text={direct.message}
          />
        )}
      </div>
    </div>
  )
}

function Outcome({ ok, warn, cmd, text }: { ok: boolean; warn?: boolean; cmd: string; text: string }) {
  return (
    <div
      className={cn(
        'min-h-[4.5rem] rounded-md border p-2.5',
        warn ? 'border-danger/50 bg-danger-soft' : ok ? 'border-success/40' : 'border-danger/40',
      )}
    >
      <p className="font-mono text-xs text-ink">$ {cmd}</p>
      <p className="mt-1 flex items-start gap-1.5 text-ink-muted">
        <span className={cn('mt-0.5 shrink-0', ok && !warn ? 'text-success' : 'text-danger')} aria-hidden>
          {ok && !warn ? <Check className="size-4" /> : <X className="size-4" />}
        </span>
        <span>{text}</span>
      </p>
    </div>
  )
}

function Aside({
  repo,
  scenario,
  broken,
}: {
  repo: Repo
  scenario: string | null
  broken: Link['id'] | null
}) {
  const s = SCENARIOS.find((x) => x.id === scenario)
  return (
    <div className="grid gap-5">
      {s && (
        <p className="rounded-md border border-accent/30 bg-accent-soft p-3 text-xs text-ink">{s.story}</p>
      )}
      <div>
        <p className="eyebrow mb-2">Verdict</p>
        <p className={cn('font-display text-lg leading-snug', broken ? 'text-danger' : 'text-success')}>
          {broken === null
            ? 'Every link holds'
            : broken === 'signature'
              ? 'The signature link is broken'
              : broken === 'packages'
                ? 'Packages does not match InRelease'
                : 'The .deb does not match Packages'}
        </p>
        {repo.edits.length > 0 && (
          <p className="mt-1 text-xs text-ink-muted">
            Changes so far:{' '}
            {repo.edits.map((e) => TAMPERS.find((t) => t.id === e)!.label.toLowerCase()).join('; ')}.
          </p>
        )}
      </div>
      <div className="grid gap-2 text-ink-muted">
        <p className="eyebrow">Why the chain works</p>
        <p>
          Only InRelease is signed. Everything below it is trusted because its checksum is listed one level
          up.
        </p>
        <p>
          An attacker can rewrite checksums, but each rewrite changes the file above, until the change reaches
          the signed text. Re-signing needs the archive’s private key.
        </p>
      </div>
      <div className="text-xs text-ink-muted">
        <p className="eyebrow mb-1.5">Remember</p>
        <p>
          signed-by limits who can vouch for a repository. It does not make its packages safe: a package can
          run scripts as root when it installs, so add only repositories you trust.
        </p>
      </div>
    </div>
  )
}
