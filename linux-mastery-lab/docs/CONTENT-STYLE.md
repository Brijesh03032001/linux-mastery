# Content style guide

All teaching text lives in `content/` and is the site's own copy. This guide is for anyone editing it.

## The voice: a professor at your side

Write as an experienced professor teaching a bright student who has never used Linux. The reader
should never need another source to follow the page.

1. **Why before how.** Open each idea with the problem it solves, then the mechanism, then the command.
2. **Define every term the first time it appears**, in plain words, then use it consistently.
   ("An _inode_ is the record the filesystem keeps about a file: its owner, permissions, size and where
   its data lives. It does not store the file's name.")
3. **One idea per paragraph. Short sentences.** Prefer "The kernel then…" over long chains of clauses.
4. **Concrete before abstract.** Show a real command and what it prints, then generalise.
5. **Analogies are a bridge, not the destination.** Give the analogy, then say exactly where it breaks.
6. **Walk through examples step by step**, numbering the steps when order matters.
7. **Anticipate the confusion.** Add a "Common mistake" or "Check yourself" box where students usually
   go wrong.
8. **Warm and direct, never chatty.** No filler ("simply", "just", "obviously", "it is easy to").
   Address the reader as "you".
9. Keep the existing spelling conventions of the file you edit.

## Accuracy rules (non-negotiable)

- Every fact, number, command and output must be correct for real Linux (Ubuntu 22.04/24.04, bash,
  GNU coreutils, systemd, OpenSSH). Keep every fact the lesson already states unless it is wrong.
- Never invent output. Show output only when you are certain of its exact form. When values vary
  (sizes, dates, PIDs, addresses), say so: "(the size and date will differ on your machine)".
- Error messages must be the exact real wording; if unsure, describe the outcome in words instead.
- Do not add statistics or claims you cannot support. When in doubt, leave it out.

## Teaching building blocks you can use

Blockquotes become boxes. Start the quote with one of these bold leads:

| Write                               | Renders as                                           |
| ----------------------------------- | ---------------------------------------------------- |
| `> **Key idea** …`                  | Key idea box (the one sentence to remember)          |
| `> **Try it** …`                    | Try-it-yourself box (link to `/playground` or a lab) |
| `> **Common mistake** …`            | Warning box                                          |
| `> **Check yourself** …`            | Small pause-and-think prompt                         |
| `> **Note** …`, `> **Important** …` | Info box                                             |
| `> **Analogy** …`                   | Analogy box                                          |

- **Workflow and concept diagrams**: a fenced code block with language `mermaid` renders as a live,
  zoomable diagram, for example ` ```mermaid title="What happens when you run ./fo.sh" ` followed by
  `flowchart LR` and the nodes. Keep labels short; at most about 12 nodes.
- **Links**: link to other lessons with relative paths (`../02-hard-links-vs-symlinks/lesson.md`),
  to command pages with `/commands/<name>`, and to the terminal with `/playground`.
- **Code**: fenced blocks with `bash` (prompt lines start with `$ `) or `text`. Prompts are styled and
  not copied.

## Structure the site depends on (do not break)

`node scripts/check-content.mjs` checks all of this; run it after editing.

Lesson (`content/NN-module/NN-slug/lesson.md`):

- First line `# Lesson N.M: Title` (keep `(Qn)` if present).
- The blockquote right after the title is the lesson header (interview question, priority, reading
  time). Keep its fields; you may reword the prose around them.
- A `## What you will be able to do…` section with a bullet list (shown as objectives).
- A section whose heading contains "summary" with a summary paragraph (shown on cards).
- The self-test: `<details>` / `<summary>Question</summary>` / blank line / answer / `</details>`.
  Keep every existing question (you may clarify wording and answers); you may add new ones.
- Images `![alt](diagrams/name.png)` must keep pointing at existing files.

Interview prep and cheat sheets: keep headings such as "The 30-second answer", "The narrated answer
(about N seconds)" with its Beat | Say | Delivery table, "Answer A/B/C: …", and the `**Q. …**` + answer
paragraphs. Case studies and mock interviews keep their tables and checklists.

## Command pages (`content/commands/<name>.md`)

Model page: `content/commands/chmod.md`. Front matter, then the sections below, in this order:

````markdown
---
name: grep
category: Viewing and searching text
summary: One sentence, starting with a verb.
synopsis: grep [OPTION]... PATTERNS [FILE]...      (from the man page SYNOPSIS)
package: grep
level: beginner | intermediate | advanced
related: egrep, find, sed, awk        (comma separated; names of other command pages)
lessons: files-permissions-storage/files-and-text-tools   (comma separated lesson ids)
tags: search, regex
aliases: (optional, e.g. egrep, fgrep)
---

## In one sentence

## How to think about it (the mental model, a small diagram or table if it helps)

## Options you will actually use (a table: Option | What it does; 4 to 8 rows)

## Examples ("### Task-shaped title" then ONE ```bash block, then 1–2 sentences)

## Common mistakes (bullets)

> **Try it** … (one concrete exercise in /playground)

## Good to know (optional: subtleties, safety, related tools)
````

Categories (use exactly these names): `Navigating the filesystem`, `Working with files`, `Viewing and
searching text`, `Transforming text`, `Permissions and ownership`, `Users and groups`, `Processes and
jobs`, `System information`, `Disks and storage`, `Services and logs`, `Packages`, `Networking`,
`Remote access`, `Archives and compression`, `Shell essentials`.
