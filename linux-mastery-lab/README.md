# Linux Mastery Lab

An interactive site that teaches Linux and operating-system engineering through lessons, animated
simulators and hands-on labs in a simulated shell. It is static, local-first and private: progress,
notes and review schedules stay in the browser.

- **Learn**: all 34 lessons, interview answers and cheat sheets, generated from the site's own `content/` folder
  at build time (never copied by hand). Callouts, flip-card self-tests, copyable terminal blocks,
  zoomable diagrams with their Mermaid sources, sticky table of contents, reading progress.
- **Simulators**: 17 step-through models (play, pause, scrub, keyboard, reduced-motion fallback),
  six of them "signature": demand paging and swap, page replacement, permission bits and the
  "Permission denied" decision tree, hard links and symlinks, systemd unit states, real-time latency.
- **Labs**: a deterministic simulated shell (TypeScript, in a Web Worker, never runs real code) with a
  virtual filesystem, permissions, links, processes and a small systemd. 12 starter labs and 6
  incident labs from the case studies; checks look at the final state, not at what you typed.
- **Practice**: timed mock interviews with the real scoring checklist, spaced-repetition flashcards,
  quizzes, a progress dashboard with streaks and achievements, highlights and notes, bookmarks,
  Cmd/Ctrl+K search, light (paper) and dark (ink) themes.

Everything simulated is labelled **Simulated**. See [docs/ACCURACY.md](docs/ACCURACY.md) for how
messages and behaviour were checked.

## Quick start

```bash
cd linux-mastery-lab
npm install
npm run dev          # regenerates content, then serves on http://localhost:5173
```

## Scripts

| Script                    | What it does                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run content`         | Converts `content/` (the site's own copy of the course) into typed JSON in `src/generated/` and copies diagrams to `public/diagrams/` (both git-ignored). Override the source with `CONTENT_SRC=/path` |
| `npm run dev`             | Content + Vite dev server                                                                                                                                                                              |
| `npm run build`           | Content, type check, production build, then `scripts/postbuild.mjs` (per-route HTML with titles and descriptions, `404.html`, and `sitemap.xml` when `SITE_URL` is set)                                |
| `npm test`                | Vitest: content checks, store, simulator models, the shell engine, and a replay of every lab's reference solution and wrong attempts                                                                   |
| `npm run test:e2e`        | Playwright against `vite preview` using your installed Chrome, including axe accessibility checks in both themes                                                                                       |
| `npm run lint` / `format` | ESLint / Prettier                                                                                                                                                                                      |
| `npm run privacy`         | Privacy scan over source and build output (must report 0 hits)                                                                                                                                         |
| `npm run budget`          | Fails if the landing page loads more than 200 KB of gzipped JavaScript                                                                                                                                 |
| `npm run verify`          | build + test + privacy + budget                                                                                                                                                                        |

### Deploying to Vercel

This folder deploys to Vercel on its own. The existing site keeps deploying to GitHub Pages from
`.github/workflows/deploy-site.yml`; the two never touch each other.

One-time setup in the Vercel dashboard:

1. **Add New → Project**, import this GitHub repository.
2. **Root Directory**: `linux-mastery-lab`. Everything the build needs, lessons included, is inside it.
3. Everything else comes from [vercel.json](vercel.json): Vite, `npm ci`, `npm run build`, output `dist`,
   long-lived caching for hashed assets, and a fallback to the app for any path.

After that, every push to `main` that changes `linux-mastery-lab/`
redeploys (other pushes are skipped by `ignoreCommand`), and pull requests get preview URLs. The
sitemap and canonical links use Vercel's production domain automatically; set `SITE_URL` in the
project's environment variables if you add a custom domain.

### Other hosts

`BASE=/my-repo/ npm run build` builds for a sub-path such as `https://<user>.github.io/my-repo/`.
Every route has its own HTML file, so deep links work on any static host, and `404.html` is the app
shell for anything else. [deploy/ci.yml](deploy/ci.yml) is a draft pull-request check (not enabled).

## Quality checks

- `npm test`: Vitest over the content, the store, every simulator model, the shell engine, and a
  replay of every lab's reference solution (and its wrong attempts).
- `npm run test:e2e`: Playwright with axe: all 34 lessons, all simulators in both themes, labs solved
  by typing and through the walkthrough, practice flows, search, themes, reduced motion, phone width.
- Lighthouse (local dev dependency): `npx vite preview --port 4291` then
  `npx lighthouse http://localhost:4291/ --only-categories=performance,accessibility,best-practices,seo`.
- The lab terminal has a **Screen reader mode** switch (off by default because xterm's mode ignores
  text typed by phone keyboards and some input methods); every command's output is announced through a
  live region either way.

## Privacy

- The pipeline never reads `*.private.md`, `the-final-answers/`, or any `.docx`, `.pdf`, `.jpg`, `.jpeg`
  (it refuses to open them even if asked), and drops the README sections about personal source files.
- `npm run privacy` checks source and build output for: your private terms, this machine's user name,
  home path and git identity (read at run time, never stored), email addresses, phone numbers,
  references to private files and absolute home paths. Supply your private terms without committing
  them:

  ```bash
  PRIVATE_TERMS_REGEX='term one|term two' npm run privacy
  # or one regex per line in privacy-terms.local.txt (git-ignored)
  ```

- No analytics, no third-party requests, fonts are self-hosted.

## Architecture

```
scripts/build-content.mjs   remark (CommonMark + GFM) -> typed blocks (src/content/types.ts)
src/content/                manifest (slim, eager) + lazy lesson, guide, practice and search chunks
src/components/content/     block renderer: callouts, terminal blocks, figures, flip cards, Q&A
src/components/ui/          shadcn-style primitives on Radix
src/simulators/<id>/        meta.ts + pure model.ts (+ tests) + index.tsx, auto-discovered
src/engine/                 the simulated shell (pure TS) and its Web Worker
src/labs/data/<id>.ts       declarative labs: start state, hints, state validators, solution
src/features/               terminal, practice (SRS, mocks, quizzes), notes and highlights
src/store/                  Zustand + StorageAdapter (IndexedDB now, ApiAdapter for the backend)
backend/                    optional FastAPI sync service (Phase 6)
```

Stack and the reasons for each choice: [docs/PLAN.md](docs/PLAN.md). Design tokens:
[docs/DESIGN-TOKENS.md](docs/DESIGN-TOKENS.md). Contributor conventions: [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

## Backend (optional)

`backend/` is a FastAPI + PostgreSQL service for signed-in sync (magic-link auth, record-level merge,
rate limiting, account deletion). The site does not need it. See [backend/README.md](backend/README.md).
