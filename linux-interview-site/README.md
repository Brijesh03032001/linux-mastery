# Linux Interview Prep: the website

A static website that combines every lesson, interview-prep page, cheat sheet, case study and mock interview from `../linux-interview-prep`. It is built with [VitePress](https://vitepress.dev). The output is plain HTML, CSS and JavaScript, so it can be hosted anywhere for free.

**What you get:** 121 pages, 52 diagrams (click one to enlarge), full-text search, a collapsible sidebar by module, "previous / next" links, a dark mode toggle, collapsible self-test answers, and a built-in highlighter with notes.

## The quickest way to publish (2 minutes, no account setup)

The folder **`dist/`** is the finished website, already built.

1. Go to <https://app.netlify.com/drop> (free).
2. Drag the **`dist`** folder onto the page.
3. You get a public link immediately. You can rename it in the site settings.

Cloudflare Pages ("Direct upload") and any static host (S3, an nginx folder, GitHub Pages from a branch) work the same way: upload the contents of `dist/`.

> `dist/` is built for a site at the **root** of a domain (for example `https://yourname.netlify.app/`). For a sub-folder address such as `https://user.github.io/my-repo/`, rebuild with `BASE=/my-repo/ npm run build` (see below).

## Publish with GitHub Pages (updates automatically)

1. Create a GitHub repository and put the **whole `linux-preparation` folder** in it, so that both `linux-interview-prep/` and `linux-interview-site/` are included. The `.gitignore` already keeps your screenshots (`*.jpeg`) and the Word file (`*.docx`) out.
2. In the repository: **Settings > Pages > Source: GitHub Actions**.
3. Push to the `main` branch. The workflow in `.github/workflows/deploy-site.yml` builds and publishes the site. The address will be `https://<your-user>.github.io/<repo-name>/`.
4. If the repository is named `<your-user>.github.io`, edit the workflow and change `BASE` to `/`.

## Highlights and notes

Visitors can select text on any page to highlight it (five colours), attach a note, keep a note per page, search their notes, and jump back to a passage from the Notes panel. The code is in `.vitepress/theme/NotesApp.vue` and is mounted in `.vitepress/theme/index.js`.

- **Storage is client-side only.** Highlights and notes are written to `localStorage` in the visitor's own browser (keys `lip-notes-v1` and `lip-prefs-v1`). The site has no backend, so nothing is uploaded, and each visitor sees only their own notes. A visitor's notes do not follow them to another browser or device. The panel has **Export Markdown**, **Export JSON** and **Import** for moving or backing them up.
- **How highlights are found again.** Each one stores its text position plus the quoted text and a little text on each side. After a reload, or after a lesson is edited slightly, the quote is searched for again. If the passage was rewritten, the panel shows "Not found on the page" and the note is kept.
- **Imported files are validated.** Only the expected fields are kept, links must be site-relative, and notes are rendered as plain text.
- **Tested so far.** Desktop Chrome and a narrow mobile-sized viewport. Not yet tested on a real phone, on touch selection handles, or in Safari. The Notes interface is hidden when printing.

## Run it on your computer

You need Node.js 20 or newer.

```
cd linux-interview-site
npm install            # first time only
npm run dev            # live preview at http://localhost:5173 (updates as you edit)
npm run build          # writes the finished site to dist/
npm run preview        # serves dist/ at http://localhost:4173 to check it
```

`npm run build` and `npm run dev` first run `scripts/prepare-content.mjs`, which reads the lessons from `../linux-interview-prep` and generates the pages and the sidebar. **Your original lesson files are never changed.**

## Updating the site after you edit a lesson

1. Edit the Markdown in `../linux-interview-prep` as before.
2. Run `npm run build` again.
3. Re-upload `dist/` (or push to GitHub, and the workflow does it for you).

New topic folders appear in the sidebar automatically, as long as they contain a `lesson.md` whose first heading looks like `# Lesson 2.5: Title`.

## Hosting under a sub-path

```
BASE=/my-repo/ npm run build
```

The `BASE` value must start and end with `/`. Use `BASE=/` (the default) for a domain root.

## Folder map

| Path | What it is |
|---|---|
| `scripts/prepare-content.mjs` | Copies and adapts the lessons, builds the home page and the sidebar |
| `.vitepress/config.mjs` | Site title, top menu, search, base path |
| `.vitepress/theme/` | Theme tweaks (diagram zoom, answer boxes) and `NotesApp.vue`, the highlight and notes feature |
| `assets/favicon.svg` | The site icon |
| `content/` | Generated pages (recreated on every build, safe to delete) |
| `dist/` | The finished website to publish (recreated on every build) |

## Before you publish: a short checklist

- **Real interview questions.** The site includes the 20 questions exactly as they were asked, and the case studies and mock interviews are built on them. Decide whether you want that public. To hide a page, delete its file from `../linux-interview-prep` before building, and check the sidebar.
- **Question 1 and your honest answers.** The pages for Q1, Q17, Q19 and Q20 contain templates with blanks. They contain no personal details unless you add them.
- **Your screenshots and Word file** are not part of the site. They are excluded from the Git repository by `.gitignore`.
- **Accuracy.** The Linux commands and outputs come from documentation and testing outside a live Ubuntu machine. The "About" page says so. Confirm exact syntax in current Ubuntu documentation before relying on it.
- **Security notes.** `npm audit` reports issues only in Vite's development server, which is not part of the published files. `npm audit --omit=dev` reports none.

## Troubleshooting

| Problem | Fix |
|---|---|
| Images or styles are missing on GitHub Pages | The site was built for the root path. Build with `BASE=/<repo-name>/` |
| `npm run build` says content not found | Keep `linux-interview-prep` next to this folder, or set `CONTENT_SRC=/path/to/linux-interview-prep` |
| A page fails to build | The error names the file. Check for an unclosed `<tag>` in plain text, and wrap such text in backticks |
| Port already in use | `npm run dev -- --port 5180` |
