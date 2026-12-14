# Linux Mastery Lab: Phase 0 plan

A static, local-first learning site that teaches Linux and OS engineering through lessons, animated simulators and a simulated shell. Content is generated at build time from the site's own `content/` folder (copied once from the course, then owned and edited here) and never copied by hand.

## 1. One-page plan

| Phase                  | Output                                                                                                                                 | Done when                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 0 Plan                 | This file, `DESIGN-TOKENS.md`, sitemap, stack choice, three key screens                                                                | Reviewed                                                                                                 |
| 1 Foundation           | Vite + React + TS scaffold, design system, content pipeline, home, library, lesson reader, Cmd+K search, themes, local progress        | All 34 lessons render, privacy scan returns 0 hits                                                       |
| 2 Signature simulators | Demand paging, page replacement, permission explorer, links and inodes, systemd states, real-time latency; shared animation primitives | Each has transport controls, a reduced-motion fallback, unit tests for its model, a link from its lesson |
| 3 Labs                 | Deterministic shell engine in a Web Worker, xterm.js terminal, 12 starter labs, 6 incident labs                                        | Every lab's reference solution replays green in Vitest; common wrong attempts fail                       |
| 4 Practice             | Mock interviews, spaced-repetition flashcards, quizzes, dashboard, achievements, highlights and notes, the 11 remaining simulators     | Data comes from the generated content, never typed by hand                                               |
| 5 Polish               | Motion pass, axe audit, bundle budget check, Playwright end-to-end, draft deploy workflow (disabled), README                           | Budget and tests pass                                                                                    |
| 6 Backend (optional)   | FastAPI + PostgreSQL service behind the existing storage interface                                                                     | pytest green; nothing in the front end changes except the adapter                                        |

Rules carried through every phase: work only inside `linux-mastery-lab/`; never read `*.private.md`, `the-final-answers/`, `.docx`, `.pdf`, `.jpg`, `.jpeg`; label every simulation "Simulated"; no third-party CDNs; no commits.

## 2. Stack choice and reasons

| Need     | Choice                                                                                                    | Why                                                                                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App      | React 19, TypeScript (strict), Vite 8                                                                     | Fast builds, first-class TS, code splitting per route                                                                                                                                                                                                       |
| Routing  | React Router 7 (declarative mode), `BrowserRouter` with `basename = import.meta.env.BASE_URL`             | Works on GitHub Pages with a 404 fallback; base path set with `BASE=/repo/` at build time                                                                                                                                                                   |
| UI kit   | **Tailwind CSS 4 + Radix primitives in shadcn/ui style** (components owned in `src/components/ui`)        | We own every pixel, which is needed for a distinctive editorial look. Radix gives tested keyboard and ARIA behaviour for dialogs, tabs, tooltips, sliders, toggles. Material UI would need to be fought to stop it looking like Material, and ships more JS |
| Motion   | Motion (`motion/react`)                                                                                   | Springs, layout and shared-element transitions, `useReducedMotion`, scroll-linked reveals. GSAP is not needed: Motion covers scroll reveals, so we avoid a second animation engine and its licence terms                                                    |
| Graphs   | React Flow (`@xyflow/react`)                                                                              | Boot chain, apt trust chain, process tree, cloud-init stages: node graphs with keyboard focus                                                                                                                                                               |
| Charts   | `d3-scale` + `d3-shape` rendered as React SVG                                                             | Small, no runtime DOM ownership conflicts, full control over accessible markup                                                                                                                                                                              |
| Terminal | xterm.js                                                                                                  | Real terminal rendering, screen-reader mode, fit addon                                                                                                                                                                                                      |
| Editors  | CodeMirror 6                                                                                              | Editing files inside labs (unit files, scripts)                                                                                                                                                                                                             |
| Content  | Build-time remark (unified) to typed JSON                                                                 | The source has raw `<details>`, tables and braces that MDX would reject; typed JSON lets us render callouts, flip cards and terminal blocks with our own components and keeps runtime JS small                                                              |
| Diagrams | Source PNGs in a pan/zoom viewer; Mermaid sources rendered on demand (lazy)                               | Zoomable for every figure, interactive when a `.mmd` exists                                                                                                                                                                                                 |
| Search   | MiniSearch, index prebuilt at build time, loaded when the palette opens                                   | No server, no binary step, fuzzy and prefix search                                                                                                                                                                                                          |
| Palette  | cmdk                                                                                                      | Accessible combobox semantics                                                                                                                                                                                                                               |
| State    | Zustand + IndexedDB (`idb-keyval`) behind a `StorageAdapter` interface                                    | `LocalAdapter` now; `ApiAdapter` later without touching components                                                                                                                                                                                          |
| Tests    | Vitest (logic and components), Playwright (end-to-end, uses the installed Chrome), `@axe-core/playwright` | As specified                                                                                                                                                                                                                                                |
| Fonts    | Ubuntu Sans and Ubuntu Sans Mono (Ubuntu Font Licence), self-hosted through `@fontsource-variable`        | The Linux Mint look; no CDN; variable fonts keep the weight count low                                                                                                                                                                                       |

## 3. Sitemap

```
/                          Home: hero, metro learning path, bento of simulators, labs, practice
/learn                     Library: learning-path map of the 10 modules
/learn/:module/:lesson     Lesson reader: Lesson | Interview answer (30 s / narrated) | Cheat sheet tabs
/simulators                Simulator gallery
/simulators/:id            One simulator (lazy-loaded)
/labs                      Lab catalogue: 12 starter + 6 incident labs
/labs/:id                  Lab workspace: brief, terminal (simulated), hints, checks
/practice                  Practice hub
/practice/mock/:id         Mock interview mode (timed, rubric, reveal)
/practice/flashcards       Spaced-repetition review
/practice/quiz             Quizzes (per lesson or mixed)
/dashboard                 Progress, streak, achievements
/notes                     Highlights, notes, bookmarks
/guides/:slug              Roadmap pages, cheat sheets, case studies
/about                     What is simulated, how accuracy is checked, privacy
```

## 4. Three key screens

**Home.** A Linux Mint style desktop: a soft mint wallpaper, a terminal window with a Mint-Y title bar typing a real fix (labelled simulated), and a working panel bar like the Cinnamon taskbar. Below it, "Your first steps" (a checklist like Mint's Welcome Screen), the command library spotlight, the ten modules as app tiles, and the learn-by-doing cards. Reduced motion shows the terminal fully typed.

**Lesson reader.** Three columns on wide screens: module rail on the left, the reading column (72 ch measure, Ubuntu Sans throughout), sticky table of contents with scroll-spy on the right. A header strip shows the lesson number, the interview question it answers, reading time and a progress bar. Tabs switch between _Lesson_, _Interview answer_ (30 s and narrated beats) and _Cheat sheet_. Blockquotes become callouts by kind, `<details>` self-tests become flip cards, code fences become copyable terminal blocks, diagrams open in a pan/zoom viewer. "Try it" cards link to the simulators and labs tagged with this lesson. Selecting text opens the highlight toolbar.

**Lab workspace.** Split view: the brief on the left (objective, progressive hints in three levels, checks that turn mint as the state satisfies them, the solution walkthrough behind a confirm), the simulated terminal on the right with a "Simulated shell" badge and a "What differs from real Linux" drawer. Commands run in a Web Worker; output is mirrored to an ARIA live region. A file panel opens VFS files in CodeMirror. When every validator passes, a short success moment plays (static check mark with reduced motion) and the "What you learned" note appears.

## 5. Accuracy policy

- Facts, numbers and commands come from the lesson sources. Simulators restate those facts; they do not introduce new ones.
- Shell error messages follow GNU coreutils and bash wording; the reference table lives in `docs/ACCURACY.md`.
- Everything that is not a real system carries a visible "Simulated" label.
