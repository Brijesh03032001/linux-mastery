# Conventions for contributors

Read this before adding a simulator, a lab or a practice feature. The reference implementation is
`src/simulators/page-replacement/`.

## Hard rules

1. Write only inside `linux-mastery-lab/`, and only in the paths your task owns. Shared files
   (`src/components/ui/*`, `src/simulators/kit/*`, `src/store/*`, `src/content/*`, `src/App.tsx`,
   `package.json`, configs) are read-only unless your task says otherwise. If you need a change there,
   say so in your report instead of editing.
2. Never read `*.private.md`, anything under `linux-interview-prep/the-final-answers/`, or any `.docx`,
   `.pdf`, `.jpg`, `.jpeg` file. Never write personal data.
3. Accuracy: every fact, number, command and output must be correct for real Linux and must agree with
   the lesson it illustrates (`content/<module>/<lesson>/lesson.md`). Quote
   error messages exactly (bash, GNU coreutils, systemd, OpenSSH). If you are not certain of an exact
   string, do not invent one: describe the outcome in words instead. Anything modelled is labelled
   "Simulated". Illustrative numbers (not measurements) are labelled "illustrative".
4. Do not add npm dependencies, do not run `npm install`, do not commit, do not start servers on
   ports 5173 or 5291 and do not use the browser (other people use them).
5. TypeScript strict, no `any` unless unavoidable (comment why). Prettier style: no semicolons,
   single quotes, width 110.

## Stack available

React 19, React Router 7 (`react-router`), Tailwind 4 (tokens below), Radix primitives through
`radix-ui` (`import { Dialog } from 'radix-ui'`), Motion (`import { motion, AnimatePresence } from 'motion/react'`),
`lucide-react` icons, `d3-scale`, `d3-shape`, `d3-array`, `@xyflow/react` (import
`'@xyflow/react/dist/style.css'` in the file that uses it), `@xterm/xterm` + `@xterm/addon-fit`,
`@codemirror/state|view|commands|language`, `zustand`, `idb-keyval`, `minisearch`, Vitest,
Testing Library, jsdom (opt in per file with `// @vitest-environment jsdom`).

Path alias: `@/` is `src/`.

## Design tokens (Tailwind classes)

Surfaces: `bg-bg`, `bg-surface`, `bg-surface-2`, `bg-surface-3`. Borders: `border-line`,
`border-line-strong`. Text: `text-ink`, `text-ink-muted`, `text-ink-faint`. Accent (amber, the only
accent): `text-accent`, `bg-accent`, `bg-accent-soft`, `text-accent-ink` (text on accent). States:
`text-success` / `bg-success-soft` (mint), `text-danger` / `bg-danger-soft` (coral), `text-info` /
`bg-info-soft` (violet). Fonts: `font-display` (serif headings), `font-sans`, `font-mono`. Helpers:
`card` (surface + hairline + soft shadow), `eyebrow` (mono small caps label), `prose-lab` (long text).
In SVG use CSS variables: `var(--accent)`, `var(--ink-muted)`, `var(--line)`, `var(--surface-2)`…
Charts: `series(i)` and `markerPath()` from the kit (Okabe–Ito colours plus marker shapes; never colour alone).

Look: classic, editorial, terminal-inspired. Hairlines, generous space, restrained glow. No emoji, no
bouncy cartoon motion, no gradients except subtle ones.

UI primitives in `src/components/ui`: `Button` (variants primary, secondary, ghost, outline, danger,
success; sizes sm, md, lg, icon, icon-sm; `asChild`), `Badge` and `SimulatedBadge`, `Card`, `Tabs*`,
`Slider` (labelled), `Switch` (labelled), `Segmented` (single choice), `Tooltip`, `Dialog` +
`DialogContent`, `Kbd`, `ProgressRing`.

## Simulators

Folder `src/simulators/<id>/` (the folder name is the URL id), discovered automatically:

- `meta.ts` exports `meta: SimulatorMeta` (`id`, `title`, `summary`, `lessons` as lesson ids,
  `signature`, `order`, `tags`). Lesson ids are `module/lesson`, for example
  `memory-and-cpu/virtual-memory-and-swap`.
- `model.ts`: pure, deterministic TypeScript with no React. All the logic lives here.
- `model.test.ts`: Vitest tests for the model. Use figures stated in the lesson as expected values.
- `index.tsx`: default-exports the component. Wrap it in `SimulatorFrame` from `../kit` with
  `meta`, `controls`, `aside`, `timeline` (if step-based) and `simplifications` (what the model leaves out).

Kit (`src/simulators/kit`): `useTimeline(count)` (play, pause, next, prev, seek, reset, speed),
`Transport` (the controls for it; Space, arrows and Home work inside the frame), `LiveRegion`
(announce each step for screen readers), `useCalmMotion()` (true under reduced motion: render steps
without transitions; never auto-play), `series`, `markerPath`, `MARKERS`.

Requirements: animated with Motion (150 to 300 ms, springs for interactive parts), a static
equivalent under reduced motion, fully keyboard operable, labelled controls, an ARIA live region for
step changes, no layout shift (reserve space), works at 360 px width.

## Lesson ids

```
linux-foundations/kernel-vs-shell            1.1
linux-foundations/boot-process-and-init      1.2
linux-foundations/filesystem-hierarchy       1.3
linux-foundations/your-linux-journey         1.4
memory-and-cpu/virtual-memory-and-swap       2.1
memory-and-cpu/page-replacement-and-lru      2.2
memory-and-cpu/monitoring-cpu-and-memory     2.3
memory-and-cpu/real-time-kernel              2.4
processes-and-environment/processes-and-signals       3.1
processes-and-environment/environment-variables       3.2
processes-and-environment/path-and-command-lookup     3.3
processes-and-environment/script-permission-denied    3.4
processes-and-environment/shell-scripting-basics      3.5
files-permissions-storage/files-and-text-tools        4.1
files-permissions-storage/hard-links-vs-symlinks      4.2
files-permissions-storage/users-groups-permissions-acls 4.3
files-permissions-storage/storage-and-filesystems     4.4
files-permissions-storage/vim-essentials              4.5
libraries-and-packaging/shared-vs-static-libraries    5.1
libraries-and-packaging/apt-and-dpkg-basics           5.2
libraries-and-packaging/deb-rpm-vs-snap-flatpak       5.3
systemd-and-services/systemd-basics                   6.1
systemd-and-services/stop-disable-mask                6.2
systemd-and-services/timers-cron-and-journald         6.3
networking-and-ssh/networking-basics                  7.1
networking-and-ssh/ssh                                7.2
virtualization-containers-cloud/containers-vs-vms     8.1
virtualization-containers-cloud/cloud-instances       8.2
virtualization-containers-cloud/cloud-init-and-images 8.3
virtualization-containers-cloud/openstack             8.4
virtualization-containers-cloud/wsl                   8.5
open-source-and-community/licenses-apache-vs-gpl      9.1
open-source-and-community/code-of-conduct             9.2
security-and-compliance/fips                          10.1
```

The source folder for lesson `module/slug` is `content/NN-module/NN-slug/`.

## Checking your work

```bash
npx vitest run src/simulators/<id>
npx tsc -b --pretty false 2>&1 | grep "src/simulators/<id>"     # only your files
npx eslint src/simulators/<id>
```

Other people are editing other folders at the same time, so ignore errors outside your paths.
