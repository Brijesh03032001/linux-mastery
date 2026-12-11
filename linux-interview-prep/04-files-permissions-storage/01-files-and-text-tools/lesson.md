# Lesson 4.1: Files, Searching and Text Tools

> **Syllabus topic 5 (supports Q11).** `touch`, `mkdir`, `rmdir`, `cp`, `mv`, `rm`. Recursive deletion and what `-f` does. Viewing files with `less`, `head`, `tail`, `nl`. Following logs with `tail -f`. `find`: file types, name patterns, modification times, `-exec`. `grep`: matching lines versus returning filenames; case sensitivity and fixed strings. Pipes and redirection: `|`, `>`, `>>`, stderr. Inodes, hard links, symbolic links, broken links and separate copies (see Lesson 4.2). Basic character transformation with `tr`.
> **Priority:** Low-to-Medium for theory. **Reading time:** 25 minutes. Examples below were run before being written down.

## What you will be able to do after this lesson

- Describe each everyday file command and its risks.
- Explain `rm -rf`, and `cp` vs `mv`.
- Use `find`, `grep`, pipes and redirection in the right combination.

---

## 1. Start with a toolbox

Linux's philosophy is **small tools that each do one thing**, joined with **pipes** so the output of one becomes the input of the next. Learning the tools is learning the vocabulary, and pipes are the grammar.

---

## 2. Making, copying, moving, deleting

| Command | Does | Notes |
|---|---|---|
| `touch f` | Create an empty file, or **update timestamps** | Does not erase an existing file |
| `mkdir d`, `mkdir -p a/b/c` | Create a directory (`-p` creates parents, no error if present) | |
| `rmdir d` | Remove an **empty** directory | Narrow, safe |
| `cp a b`, `cp -r d1 d2`, `cp -a` | Copy (`-r` recursive, `-a` archive: keeps permissions, times, symlinks) | Creates a **new, separate file** with its own inode |
| `mv a b` | Move or **rename** | Within a filesystem it only changes a directory entry. Across filesystems it **copies then deletes** |
| `rm f`, `rm -r d`, `rm -f`, `rm -i` | Remove | **No recycle bin.** Gone |

### `rm -rf`

`-r` recurses into directories, and **`-f` (force)** suppresses prompts and ignores nonexistent files and many errors. It does **not** override permissions on the directory. It removes **everything below** without asking. The disaster pattern is a variable that is empty or a wrong path (`rm -rf "$DIR/"` with `DIR` unset becomes `rm -rf /`). Protect with `${DIR:?}`, use `rm -ri` or `-I` for a check, and list first with `ls`. (Modern GNU `rm` refuses `/` by default, via `--preserve-root`, but not many other disasters.)

### `cp` vs `mv`

`cp` leaves the original and makes a copy. `mv` keeps one file and changes its name or location, which is instant on the same filesystem (the inode does not change) and a copy plus delete across filesystems.

---

## 3. Viewing files

| Command | Use |
|---|---|
| `cat f` | Print a whole (small) file. `cat -n` numbers lines |
| `less f` | Page through a file: `/text` search, `n` next, `G` end, `g` start, `q` quit |
| `head -n 5 f`, `tail -n 5 f` | First / last lines |
| `tail -f f` | **Follow** a file as it grows (log watching). `tail -F` survives log rotation |
| `nl f` | Number lines |
| `wc -l f` | Count lines (`-w` words, `-c` bytes) |
| `file f`, `stat f` | Type, and full metadata including inode |

---

## 4. `find`: search the filesystem by attributes

`find WHERE CONDITIONS ACTION`

| Example | Meaning |
|---|---|
| `find . -name '*.log'` | By name pattern (**quote the pattern** so the shell does not expand it) |
| `find . -iname 'readme*'` | Case-insensitive |
| `find /var -type f -size +100M` | Regular files over 100 MB (`-type d` directories, `l` symlinks) |
| `find . -mtime -1` | Modified in the last day (`-mtime +7`: more than 7 days ago) |
| `find . -user asha -perm -u+x` | By owner and permission |
| `find . -type f -name '*.tmp' -delete` | Delete matches (careful) |
| `find . -name '*.log' -type f -exec wc -c {} \;` | Run a command on each match (`{}` is the file). Tested: printed `1 ./d/e/z.log` |
| `find . -type f -print0 \| xargs -0 grep foo` | Safe with spaces in names |
| `find . -xtype l` | Broken symlinks |

`find` looks at **attributes** (name, time, size, type). It does **not** search file contents. That is `grep`.

---

## 5. `grep`: search **contents**

| Option | Meaning |
|---|---|
| `grep foo file` | Print **matching lines** |
| `-i` | Ignore case (matching is **case sensitive** by default) |
| `-r` | Recurse into directories |
| `-n` | Show line numbers |
| `-l` | Print only the **filenames** that match, not the lines |
| `-c` | Count matching lines per file |
| `-v` | Invert: lines that **don't** match |
| `-F` | **Fixed string**: no regular-expression meaning (`.` and `*` are literal) |
| `-E` | Extended regular expressions |
| `-w` | Match whole words |

Tested: with `g1.txt` containing `foo bar`, `grep foo *.txt` printed `g1.txt:foo bar`, `grep -l foo *.txt` printed only `g1.txt`, and `grep -c foo g1.txt` printed `1`.

**Lines vs filenames:** `grep` returns **matching lines** by default. `-l` returns **which files** match. `find` returns **files by attribute**. A common pair: `grep -rl 'ERROR' /var/log` (which files mention ERROR).

---

## 6. Pipes and redirection

| Syntax | Meaning |
|---|---|
| `cmd1 \| cmd2` | Pipe: stdout of cmd1 to stdin of cmd2 |
| `cmd > f` | Send stdout to file, **overwriting** |
| `cmd >> f` | **Append** |
| `cmd 2> f` | Send **stderr** to a file |
| `cmd > f 2>&1` | stdout **and** stderr to the file |
| `cmd < f` | Read stdin from a file |

Tested: `ls /nonexistent > out.txt 2> err.txt` left `out.txt` empty (0 bytes) and put the error message in `err.txt`. A pipe carries only **stdout**. To pipe errors too: `cmd 2>&1 | less`.

![Standard streams, pipes and redirection](diagrams/pipes-and-redirection.png)

### Useful text tools

| Tool | Use |
|---|---|
| `sort`, `sort -u`, `uniq -c` | Order lines, unique, count duplicates |
| `cut -d, -f2 f` | Pick a column |
| `tr 'a-z' 'A-Z'` | **Translate characters** (tested: `echo Hello \| tr 'a-z' 'A-Z'` gave `HELLO`). `tr -d '\r'` deletes carriage returns. `tr -s ' '` squeezes repeats. Reads stdin only |
| `sed 's/old/new/g'` | Stream editor: substitute |
| `awk '{print $1}'` | Field-based processing |
| `wc`, `head`, `tail`, `tee` | Count, trim, copy a stream to a file and on |

Example: top 5 most common source IPs in a log: `awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5`.

---

## 7. Inodes, links and copies (recap)

`cp` creates a **separate file** (new inode). A **hard link** is another name for the same inode. A **symlink** is a file containing a path and **breaks** ("broken link") if the target goes away. Full detail in Lesson 4.2.

---

## 8. Tell it like this (about 45 seconds)

> "The core tools are `touch`, `mkdir`, `cp`, `mv` and `rm`. Remember `rm` has no recycle bin and `rm -rf` removes recursively without asking, so I double-check paths and variables. To read files I use `less`, `head`, `tail` and `tail -f` to follow logs. `find` selects files by attributes like name, type, size and age, and can run a command with `-exec`, while `grep` searches the contents, returning matching lines, or with `-l` just the filenames. I combine them with pipes, and redirect with `>` to overwrite, `>>` to append and `2>` for errors."

---

## 9. Self-test

<details><summary>1. <code>find</code> vs <code>grep</code>?</summary>`find` selects files by attributes (name, type, size, time). `grep` searches file contents.</details>
<details><summary>2. <code>grep -l</code> returns what?</summary>The names of files that contain a match, not the lines.</details>
<details><summary>3. What does <code>rm -f</code> do?</summary>Suppresses prompts and ignores missing files. It does not make deletion safer or bypass directory permissions.</details>
<details><summary>4. <code>&gt;</code> vs <code>&gt;&gt;</code>?</summary>Overwrite vs append.</details>
<details><summary>5. How do you capture both stdout and stderr in one file?</summary>`cmd > f 2>&1`.</details>
<details><summary>6. <code>tail -f</code>?</summary>Follows a file as it grows. `-F` also follows across log rotation.</details>
<details><summary>7. Does <code>touch</code> erase an existing file?</summary>No. It updates timestamps.</details>

## 10. Summary

Small tools joined by pipes. `rm` is permanent and `-rf` is dangerous. `find` selects by attributes and can `-exec`, `grep` searches contents (`-l` for filenames, `-i`, `-F`). Redirection: `>` overwrite, `>>` append, `2>` stderr, `2>&1` both. `tr` translates characters from stdin. Copies are separate files, hard links share an inode, symlinks hold a path.
