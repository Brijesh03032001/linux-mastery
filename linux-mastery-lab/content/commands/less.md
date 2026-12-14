---
name: less
category: Viewing and searching text
summary: Page through a file or command output one screen at a time, with search.
synopsis: less [-[+]aABcCdeEfFgGiIJKLmMnNqQrRsSuUVwWX~] [-b space] [-h lines] [-j line] [-k keyfile] [-{oO} logfile] [-p pattern] [-P prompt] [-t tag] [-T tagsfile] [-x tab,...] [-y lines] [-[z] lines] [-# shift] [+[+]cmd] [--] [filename]...
package: less
level: beginner
related: cat, head, tail, grep, man
lessons: files-permissions-storage/files-and-text-tools
tags: pager, view, search, logs
---

## In one sentence

`less` is a **pager**: it shows a file or a command's output one screen at a time, lets you move and
search, and never changes the file.

## How to think about it

`cat` pours a whole file onto the screen at once. `less` opens a window onto it instead. It reads only
what it needs to display, so it opens a multi-gigabyte log immediately. It is also the pager that `man`
uses, so the keys you learn here work in every manual page.

| Key                           | Action                                                                      |
| ----------------------------- | --------------------------------------------------------------------------- |
| `Space` or `f` / `b`          | Forward one screen / back one screen                                        |
| `j` / `k` (or the arrow keys) | Down one line / up one line                                                 |
| `g` / `G`                     | Go to the first line / the last line                                        |
| `/text` then `Enter`          | Search forward for `text` (a regular expression)                            |
| `?text` then `Enter`          | Search backward                                                             |
| `n` / `N`                     | Next match / previous match                                                 |
| `F`                           | Follow the end of a growing file, like `tail -f` (Ctrl+C stops following)   |
| `&text`                       | Show only the lines that match `text` (`&` and Enter alone shows all again) |
| `h` / `q`                     | Help / quit                                                                 |

> **Key idea** When in doubt, press `q`. It always gets you out of `less` and back to the prompt.

## Options you will actually use

| Option   | What it does                                                                         |
| -------- | ------------------------------------------------------------------------------------ |
| `-N`     | Show line numbers                                                                    |
| `-S`     | Chop long lines instead of wrapping them (scroll sideways with the arrow keys)       |
| `-i`     | Make searches ignore case, unless the search text contains a capital letter          |
| `-R`     | Show colours from programs such as `grep --color=always` instead of raw escape codes |
| `-F`     | Quit at once if everything fits on one screen                                        |
| `+F`     | Start in follow mode, at the end of the file                                         |
| `+/text` | Open at the first line that matches `text`                                           |

## Examples

### Read a long file

```bash
$ less /usr/share/common-licenses/GPL-3
```

Press Space to move down a page, `/warranty` and Enter to search, `n` for the next match and `q` to
quit.

### Page through the output of a command

```bash
$ ls -l /usr/bin | less
```

Anything that prints too much can be piped into `less`. To include error messages too, write
`command 2>&1 | less`.

### Open a log at the first error

```bash
$ less -N +/ERROR app.log
```

`less` opens with line numbers at the first line containing `ERROR`; press `n` to jump to the next one.

### Watch a log as it grows

```bash
$ sudo less +F /var/log/syslog
```

New lines appear as they are written. Press Ctrl+C to stop following and scroll or search, then `F` to
follow again.

### Keep colours when paging

```bash
$ sudo grep --color=always -n 'fail' /var/log/auth.log | less -R
```

Without `-R`, the colour codes show up as `ESC[01;31m` clutter.

## Common mistakes

- **Not knowing how to leave.** `q` quits. Ctrl+C does not quit `less`; it only interrupts a search or
  follow mode.
- **Trying to type into the file.** `less` is read-only. Press `v` to open the file in your editor
  (from `$VISUAL` or `$EDITOR`), or use an editor in the first place.
- **Seeing escape codes instead of colours.** Add `-R`, and ask the program for colour explicitly
  (`--color=always`), since most programs turn colour off when writing into a pipe.
- **Searching for text with special characters.** The search is a regular expression, so `/1.2` also
  matches `1x2`. Escape the dot: `/1\.2`.

> **Try it** In the [playground](/playground), run `less /etc/passwd`. The playground's `less` prints
> the whole file at once (a simplification), so practise the keys `Space`, `/`, `n`, `G`, `g` and `q` on
> a real Linux machine.

## Good to know

- `more` is the older, simpler pager; `less` does everything `more` does and can also scroll backwards.
- `man` pages open in `less`, so `/` searches a manual page.
- `zless` reads `.gz` compressed files directly, which is handy for rotated logs such as
  `syslog.2.gz`.
