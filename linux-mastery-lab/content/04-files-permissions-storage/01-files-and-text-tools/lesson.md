# Lesson 4.1: Files, Searching and Text Tools

> **Syllabus topic 5 (supports Q11).** `touch`, `mkdir`, `rmdir`, `cp`, `mv`, `rm`. Recursive deletion and what `-f` does. Viewing files with `less`, `head`, `tail`, `nl`. Following logs with `tail -f`. `find`: file types, name patterns, modification times, `-exec`. `grep`: matching lines versus returning filenames; case sensitivity and fixed strings. Pipes and redirection: `|`, `>`, `>>`, stderr. Inodes, hard links, symbolic links, broken links and separate copies (see Lesson 4.2). Basic character transformation with `tr`.
> **Priority:** Low-to-Medium for theory. **Reading time:** 40 minutes. The outputs shown are exact for the sample files created in each example; anything that differs per machine (sizes, dates, counts) is marked.

## What you will be able to do after this lesson

- Create, copy, move, rename and delete files and directories, and explain the risk in each (`rm -rf`, `cp` versus `mv`).
- Read files of any size with `cat`, `less`, `head` and `tail`, and follow a growing log with `tail -f`.
- Explain standard input, output and error, and use pipes and redirection (`|`, `>`, `>>`, `2>`, `2>&1`).
- Search inside files with `grep`, and choose between matching lines, filenames and counts.
- Find files by name, type, size and age with `find`, and act on each match with `-exec` or `xargs`.
- Build a pipeline such as `sort | uniq -c | sort -rn` to answer a real question about a file.

---

## 1. Why Linux works this way: small tools joined by pipes

Imagine a web server log with two million lines. Your manager asks: "Which addresses hit us most today?"

There is no program called "find-the-busiest-addresses". Linux gives you something better: a set of **small tools**, each doing one job on lines of text, and a way to **join** them.

```bash
$ awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5
```

Read it left to right: take the first word of every line, sort those words, count each group, sort by the count with the biggest first, keep the top five. The `|` character is a **pipe**: it sends the output of one command straight into the next.

> **Key idea** Each tool does one small job on a stream of text lines. Pipes join the tools, so you build the program you need on the spot. The tools are the vocabulary; pipes are the grammar.

A few words this lesson uses all the time:

- A **command** is the program you run, the first word you type (`sort`).
- An **argument** is anything after it, such as a file name or a search pattern.
- An **option** (also called a flag) changes how the command behaves. It starts with `-` (`-r`) or `--` (`--reverse`). Short options can be combined: `-rn` means `-r -n`.
- A **path** names a file. An **absolute** path starts at the root of the tree, `/` (`/var/log/syslog`). A **relative** path starts from your current directory (`notes/todo.txt`).

By the end of this lesson you will build that pipeline yourself and be able to explain every piece of it.

---

## 2. Making, copying, moving and deleting

| Command                    | Example           | What it does                                                                                                                 | Watch out for                                      |
| -------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| [`touch`](/commands/touch) | `touch notes.txt` | Creates an empty file, or updates the timestamps of an existing one                                                          | Never erases contents                              |
| [`mkdir`](/commands/mkdir) | `mkdir -p a/b/c`  | Creates a directory. `-p` also creates missing parents and does not complain if it already exists                            |                                                    |
| [`rmdir`](/commands/rmdir) | `rmdir old`       | Removes an **empty** directory                                                                                               | Refuses if anything is inside, which makes it safe |
| [`cp`](/commands/cp)       | `cp a.txt b.txt`  | Copies. `-r` copies a whole directory tree. `-a` (archive) copies a tree and also keeps permissions, timestamps and symlinks | Overwrites `b.txt` without asking                  |
| [`mv`](/commands/mv)       | `mv a.txt b.txt`  | Moves or renames                                                                                                             | Overwrites `b.txt` without asking                  |
| [`rm`](/commands/rm)       | `rm a.txt`        | Removes. `-r` for directories, `-i` asks first                                                                               | **No recycle bin.** Gone                           |

### A first walk-through

```bash
$ mkdir -p project/docs
$ touch project/notes.txt
$ cp project/notes.txt project/docs/
$ mv project/notes.txt project/todo.txt
$ ls project
docs  todo.txt
$ ls project/docs
notes.txt
```

1. `mkdir -p` creates `project` and `project/docs` in one step.
2. `touch` creates an empty file called `notes.txt`.
3. `cp` makes a second, independent file. A destination that is a directory (here `project/docs/`) means "put the copy inside it, with the same name".
4. `mv` gives `notes.txt` a new name. Source and destination are in the same directory, so this is a pure rename.

> **Try it** Run the six commands above in the [playground](/playground), then `ls -R project` to see the whole tree at once.

### `touch`: create a file, or refresh its clock

Every file records when its contents were last changed, its **modification time** (mtime for short). If the file does not exist, `touch` creates it empty. If it does exist, `touch` sets its timestamps to now and leaves the contents alone. Build tools use timestamps to decide what to rebuild, which is why "touching" a file is a real technique, not only a way to make empty files.

### `cp` versus `mv`: what really happens

To understand the difference you need one term. An **inode** is the record the filesystem keeps about a file: its owner, permissions, size, timestamps and where its data lives. A directory does not hold files; it holds **names**, and each name points to an inode. (Lesson 4.2 tells the full story.)

- **`cp`** creates a **new inode** and copies the data into it. You now have two independent files. Editing one does not change the other. A large file takes a while to copy.
- **`mv` within one filesystem** changes only the name: it removes the old directory entry and adds a new one pointing to the **same inode**. No data moves, so it is instant, even for a 50 GB file.
- **`mv` to a different filesystem** cannot do that. A **filesystem** is the structure on one disk or partition that stores files (Lesson 4.4), and a name on one filesystem cannot point to an inode on another. So `mv` **copies the data, then deletes the original**. For big files, that is slow.

> **Common mistake** `cp` and `mv` replace an existing destination without asking. `cp report.txt backup.txt` destroys the old `backup.txt`. Add `-i` ("interactive": ask before overwriting) when the destination might already exist.

### `rm`: there is no undo

`rm` removes a file's **name**. There is no recycle bin and no "are you sure?" by default. Once the last name is gone and no program has the file open, the space is freed.

- `rm` refuses to remove a directory unless you add `-r` (**recursive**: go inside and remove everything below).
- `rmdir` removes only empty directories, so it cannot destroy anything by accident.
- `-i` asks before every file. `-I` asks **once** before removing more than three files or before a recursive removal, which is a good everyday safety net.
- `-f` (**force**) never prompts and ignores files that do not exist. It gives you **no extra power**: if you lack permission to change the directory, `rm -f` still fails.

### Why `rm -rf` is feared

`rm -rf` removes everything below a path, without a single question. The classic disaster is a variable that turns out to be empty:

```bash
DIR=/srv/app/cache
rm -rf "$DIR"/*
```

If `DIR` is misspelled or never set, the shell expands `"$DIR"/*` to `/*`, which means every top-level directory: `/bin`, `/etc`, `/home` and the rest. GNU `rm` refuses to remove `/` itself (its `--preserve-root` default), but `/*` is a list of other directories, so that guard does not help.

How to protect yourself:

1. Write `"${DIR:?}"` instead of `"$DIR"`. If `DIR` is unset or empty, the shell stops with an error before `rm` ever runs: `rm -rf "${DIR:?}"/*`.
2. Run `ls` with exactly the same path first, and read what it lists.
3. Use `rm -rI` so you get one confirmation.
4. In scripts, `set -u` makes using an **unset** variable an error (it does not catch a variable that is set but empty).

> **Common mistake** Thinking `-f` makes `rm` "safer" or "stronger". It only removes the prompts and the complaints about missing files. The danger in `rm -rf` comes from `-r` combined with a wrong path.

---

## 3. Reading files

Different files need different tools. A ten-line config file can go straight to the screen. A 2 GB log cannot.

| Command                           | Use it for                                                                 |
| --------------------------------- | -------------------------------------------------------------------------- |
| [`cat`](/commands/cat) `f`        | Print a whole **small** file. `cat -n` numbers the lines                   |
| [`less`](/commands/less) `f`      | Page through a file of any size, forwards and backwards                    |
| [`head`](/commands/head) `-n 5 f` | The first 5 lines (10 if you omit `-n`)                                    |
| [`tail`](/commands/tail) `-n 5 f` | The last 5 lines                                                           |
| `tail -f f`                       | **Follow** a file: print new lines as they are added. Stop with Ctrl+C     |
| `nl f`                            | Print with line numbers (blank lines are not numbered by default)          |
| [`wc`](/commands/wc) `-l f`       | Count lines (`-w` words, `-c` bytes)                                       |
| [`file`](/commands/file) `f`      | Say what kind of data a file holds (text, image, program)                  |
| [`stat`](/commands/stat) `f`      | Show the inode details: size, permissions, owner, inode number, timestamps |

A short walk-through with the account list every Linux system has:

```bash
$ head -n 2 /etc/passwd
root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
$ file /etc/passwd
/etc/passwd: ASCII text
$ wc -l /etc/passwd
35 /etc/passwd
```

The first two lines are the same on every Ubuntu system. The line count differs from machine to machine.

### Moving around in `less`

| Key                | Does                        |
| ------------------ | --------------------------- |
| Space / `b`        | Page down / page up         |
| `/word` then Enter | Search forward for `word`   |
| `n` / `N`          | Next / previous match       |
| `g` / `G`          | Jump to the start / the end |
| `q`                | Quit                        |

### Following a log with `tail -f`

`tail -f /var/log/syslog` prints the last lines, then waits and prints each new line as it arrives. It is how you watch a service while you test it.

Logs are often **rotated**: a tool such as `logrotate` renames `app.log` to `app.log.1` and starts a fresh, empty `app.log`. `tail -f` keeps reading the renamed old file, so it goes quiet. `tail -F` follows the **name**: it notices the new `app.log` and switches to it.

> **Common mistake** Running `cat` on a huge or binary file. The terminal fills with garbage and may stop displaying text correctly. Check with `file` first, use `less` for large files, and type `reset` if the terminal is already scrambled.

---

## 4. Standard streams, redirection and pipes

### Three channels every program gets

When a program starts, it already has three open channels, called **standard streams**. Each has a number, its **file descriptor**: the small integer a process uses to refer to something it has open.

| Stream                       | Number | Normally connected to | Used for                   |
| ---------------------------- | ------ | --------------------- | -------------------------- |
| **stdin** (standard input)   | 0      | The keyboard          | Data the program reads     |
| **stdout** (standard output) | 1      | The screen            | Normal results             |
| **stderr** (standard error)  | 2      | The screen            | Error and warning messages |

```mermaid title="The three standard streams"
flowchart LR
  IN["keyboard or file"] -->|"stdin (0)"| P["command"]
  P -->|"stdout (1)"| OUT["screen, file or next command"]
  P -->|"stderr (2)"| ERR["screen or error file"]
```

Why keep errors separate? So that when you send results into a file or into another program, the errors still reach your eyes instead of getting mixed into the data.

### Redirection: connecting a stream to a file

**Redirection** tells the shell to connect a stream to a file instead of the screen or keyboard. The shell sets this up **before** the command starts; the command itself never sees the `>`.

| Syntax             | Meaning                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------- |
| `cmd > f`          | stdout to file `f`, **overwriting** it (the file is emptied first)                      |
| `cmd >> f`         | stdout to `f`, **appending** to the end                                                 |
| `cmd 2> f`         | stderr to `f`                                                                           |
| `cmd > f 2>&1`     | stdout to `f`, then stderr to wherever stdout now goes: **both** in `f`                 |
| `cmd &> f`         | Bash shorthand for the line above                                                       |
| `cmd 2> /dev/null` | Throw errors away. `/dev/null` is a special file that discards everything written to it |
| `cmd < f`          | stdin **from** file `f`                                                                 |

A worked example, with one file that exists and one that does not:

```bash
$ ls /etc/hostname /nonexistent > out.txt 2> err.txt
$ cat out.txt
/etc/hostname
$ cat err.txt
ls: cannot access '/nonexistent': No such file or directory
```

Nothing appeared on the screen during the `ls`: the result went to `out.txt` and the error to `err.txt`. If the only path had been `/nonexistent`, `out.txt` would have been created but left empty (0 bytes).

![Standard streams, pipes and redirection](diagrams/pipes-and-redirection.png)

### Order matters in `2>&1`

The shell reads redirections **from left to right**, and `2>&1` means "point stderr at whatever stdout points at **right now**".

1. `cmd > f 2>&1`: first stdout goes to `f`, then stderr copies that. Both end up in `f`.
2. `cmd 2>&1 > f`: first stderr copies stdout, which is still the screen; then stdout moves to `f`. Errors still go to the screen.

> **Common mistake** `sort names.txt > names.txt` leaves you with an **empty** file. The shell empties `names.txt` to set up the `>` before `sort` runs, so `sort` reads nothing. Write to a new file and rename it, or use `sort -o names.txt names.txt`, which is safe.

> **Common mistake** `sudo echo "x" > /etc/app.conf` fails with "Permission denied". `sudo` applies to `echo`, but the redirection is done by **your own shell**, as you. Use `echo "x" | sudo tee /etc/app.conf`. Here [`tee`](/commands/tee) runs as root and writes the file (add `-a` to append, and `> /dev/null` if you do not want the copy on screen).

### Pipes: one command's output is the next one's input

`cmd1 | cmd2` connects the stdout of `cmd1` to the stdin of `cmd2`. Both commands run **at the same time**: `cmd2` starts working on the first lines while `cmd1` is still producing more. No temporary file is involved.

A pipe carries **only stdout**. Errors from `cmd1` still go to the screen. To send them through the pipe too, merge them first: `cmd1 2>&1 | less`.

> **Analogy** A pipeline is like an assembly line: each station does one job and passes the piece on. Where it breaks: on a real assembly line one item moves at a time, while in a pipeline all the commands run at once and data streams through continuously.

> **Try it** In the [playground](/playground), run `ls /etc/hostname /nonexistent > out.txt 2> err.txt`, then `cat out.txt` and `cat err.txt`. Then run `ls /etc/hostname /nonexistent > all.txt 2>&1` and `cat all.txt`: both lines are now in one file.

---

## 5. `grep`: search inside files

[`grep`](/commands/grep) reads text line by line and prints every line that contains a **pattern**. It answers "where in these files is this text?".

Create a small log to practise on:

```bash
$ printf 'INFO start\nERROR disk full\nWARN slow\nerror retry failed\nINFO stop\n' > app.log
$ printf 'buy milk\n' > notes.txt
```

(`printf` prints its text, and `\n` means "end of line", so `app.log` gets five lines.)

### Lines, counts and filenames

```bash
$ grep ERROR app.log
ERROR disk full
$ grep -i error app.log
ERROR disk full
error retry failed
$ grep -n -i error app.log
2:ERROR disk full
4:error retry failed
$ grep -c -i error app.log
2
$ grep -v INFO app.log
ERROR disk full
WARN slow
error retry failed
```

Step by step:

1. Matching is **case sensitive** by default, so `ERROR` does not match `error`.
2. `-i` ignores case.
3. `-n` adds the line number.
4. `-c` prints how many lines match instead of the lines themselves.
5. `-v` inverts: lines that do **not** match.

With several files, `grep` puts the filename in front of each line, and `-l` prints **only the names** of files that contain a match:

```bash
$ grep ERROR app.log notes.txt
app.log:ERROR disk full
$ grep -l ERROR app.log notes.txt
app.log
$ grep -c ERROR app.log notes.txt
app.log:1
notes.txt:0
```

### The options you will use most

| Option | Meaning                                                                     |
| ------ | --------------------------------------------------------------------------- |
| `-i`   | Ignore case                                                                 |
| `-n`   | Show line numbers                                                           |
| `-v`   | Invert: lines that do **not** match                                         |
| `-c`   | Count matching lines per file                                               |
| `-l`   | Print only the **filenames** that contain a match                           |
| `-r`   | Search every file under a directory, recursively                            |
| `-w`   | Match whole words only (`-w cat` does not match `concat`)                   |
| `-F`   | **Fixed string**: treat the pattern as plain text, not a regular expression |
| `-E`   | Extended regular expressions, so `\|` means "or": `grep -E 'ERROR\|WARN'`   |

### Patterns are regular expressions

By default the pattern is a **regular expression** (regex): a small language for describing text. A few characters have special meaning:

| Pattern  | Matches                            |
| -------- | ---------------------------------- |
| `^ERROR` | `ERROR` at the **start** of a line |
| `full$`  | `full` at the **end** of a line    |
| `.`      | Any single character               |
| `x*`     | Zero or more `x`                   |
| `[0-9]`  | One digit                          |

So `grep '^ERROR' app.log` prints `ERROR disk full`, and `grep '1.5'` matches `1.5` but also `125`. When you mean the characters literally (a version number, an IP address), use `-F`: `grep -F '1.5'`.

> **Common mistake** Leaving the pattern unquoted. In `grep a*b file`, the shell may expand `a*b` into matching filenames before `grep` sees it. Put patterns in **single quotes**: `grep 'a*b' file`.

### Lines versus filenames

`grep` returns **matching lines** by default. `-l` returns **which files** match. A very common pair on a real Linux machine:

```bash
$ grep -rl 'ERROR' /var/log
$ grep -rn 'PermitRootLogin' /etc/ssh
```

The first lists the files under `/var/log` that mention `ERROR`. The second shows each matching line in the SSH configuration, with its file and line number. (Some files in `/var/log` are readable only by administrators, so expect a few "Permission denied" messages unless you use `sudo`.)

> **Try it** In the [playground](/playground), create `app.log` with the `printf` line above and run each `grep` command from this section. Then try `grep -c nologin /etc/passwd` to count the accounts that cannot log in.

---

## 6. `find`: search for files by their attributes

`grep` looks inside files. [`find`](/commands/find) looks at the files themselves: their **name, type, size, age, owner and permissions**. It answers "which files are these?".

```text
find   WHERE   TESTS             ACTION
find   /var    -name '*.log'     -print   (the default action)
```

`find` walks the whole tree below `WHERE`, applies the **tests** to every file and directory it meets, and runs the **action** on each one that passes.

### A worked example

```bash
$ mkdir -p demo/logs demo/src
$ touch demo/logs/app.log demo/src/main.c demo/README
$ find demo -name '*.log'
demo/logs/app.log
$ find demo -type f -name '*.c'
demo/src/main.c
$ find demo -name '*.log' -exec wc -c {} \;
0 demo/logs/app.log
```

1. `-name '*.log'` matches names ending in `.log`. `*` means "any characters".
2. `-type f` keeps only regular files. Two tests side by side must **both** be true.
3. `-exec wc -c {} \;` runs `wc -c` on each match; `{}` is replaced by the file's path. The file is empty, so its size is 0 bytes.

### The tests you will use most

| Test                            | Meaning                                            |
| ------------------------------- | -------------------------------------------------- |
| `-name '*.log'`                 | Name matches the pattern (**quote it**)            |
| `-iname 'readme*'`              | Same, ignoring case                                |
| `-type f`, `-type d`, `-type l` | Regular file, directory, symbolic link             |
| `-size +100M`                   | Bigger than 100 MiB (`k` and `G` work too)         |
| `-mtime -1`                     | Modified less than 24 hours ago                    |
| `-mtime +7`                     | Modified more than 7 whole days ago                |
| `-mmin -30`                     | Modified in the last 30 minutes                    |
| `-user asha`                    | Owned by user `asha`                               |
| `-perm -u+x`                    | Owner has execute permission                       |
| `-xtype l`                      | A **broken** symbolic link (its target is missing) |
| `-o`, `!`                       | OR, NOT. Group with `\( ... \)`                    |

`find` counts age in whole 24-hour periods and drops the fraction, so `-mtime +7` really matches files that are **8 days or older**.

### Acting on what you find

| Action            | Meaning                                                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `-print`          | Print the path (the default)                                                                                                              |
| `-exec cmd {} \;` | Run `cmd` once **per file**. The `\;` marks the end of `cmd`; the backslash stops the shell from reading `;` as the end of the whole line |
| `-exec cmd {} +`  | Run `cmd` once with **many files** at a time. Much faster for thousands of matches                                                        |
| `-delete`         | Delete each match. Careful (see below)                                                                                                    |

To pass the results to another command through a pipe, use [`xargs`](/commands/xargs), which reads names from stdin and turns them into arguments. File names can contain spaces, so separate them with a null character on both sides:

```bash
$ find . -type f -name '*.tmp' -print0 | xargs -0 rm
```

> **Common mistake** Putting `-delete` first. `find` evaluates its expression from left to right, so `find . -delete -name '*.tmp'` deletes **everything** under `.` and only then checks the name. Always put `-delete` last, and run the command once **without** `-delete` to see what it would remove.

> **Common mistake** Writing `find . -name *.log` without quotes. If the current directory contains a `.log` file, the shell replaces `*.log` with that name before `find` runs, and you search for the wrong thing (or get an error). Quote the pattern: `'*.log'`.

When you search from `/` as a normal user, `find` prints "Permission denied" for every directory it cannot enter. Redirection from section 4 hides that noise: `find / -name sshd_config 2> /dev/null`.

### `find` or `grep`?

> **Key idea** `find` selects **files** by their attributes (name, type, size, age). It never looks inside them. `grep` searches the **contents** and returns lines. Combine them when you need both: `find /var/log -name '*.log' -mtime -1 -exec grep -l ERROR {} +` lists the logs changed in the last day that mention `ERROR`.

---

## 7. Text tools and pipelines

These tools all read lines (from files or from stdin) and write lines to stdout, which is exactly why they plug together.

| Tool                       | Does                                                                                                                               | Example                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| [`sort`](/commands/sort)   | Sorts lines. `-n` numerically, `-r` reversed, `-h` human sizes (`2K`, `1G`), `-u` unique, `-t: -k3` by the 3rd `:`-separated field | `sort -rn counts.txt`     |
| [`uniq`](/commands/uniq)   | Collapses **adjacent** duplicate lines. `-c` counts them, `-d` shows only duplicates                                               | `sort f \| uniq -c`       |
| [`cut`](/commands/cut)     | Picks columns. `-d` sets the separator, `-f` the field numbers                                                                     | `cut -d: -f1 /etc/passwd` |
| [`tr`](/commands/tr)       | Translates or deletes **characters**. Reads stdin only                                                                             | `tr 'a-z' 'A-Z'`          |
| [`sed`](/commands/sed)     | Stream editor: edits each line as it passes                                                                                        | `sed 's/old/new/g' f`     |
| [`awk`](/commands/awk)     | Splits each line into fields (`$1`, `$2`...) and processes them                                                                    | `awk '{print $1}' f`      |
| `wc`, `head`, `tail`       | Count lines, keep the first or last lines                                                                                          | `head -5`                 |
| [`tee`](/commands/tee)     | Copies its input to a file **and** passes it on                                                                                    | `cmd \| tee out.txt`      |
| [`xargs`](/commands/xargs) | Turns input lines into arguments for another command                                                                               | `xargs -0 rm`             |

### Worked example 1: counting with `sort | uniq -c`

```bash
$ printf 'apple\nbanana\napple\ncherry\napple\nbanana\n' > fruit.txt
$ sort fruit.txt
apple
apple
apple
banana
banana
cherry
$ sort fruit.txt | uniq -c
      3 apple
      2 banana
      1 cherry
$ sort fruit.txt | uniq -c | sort -rn | head -2
      3 apple
      2 banana
```

1. `sort` puts equal lines next to each other.
2. `uniq -c` collapses each run of equal lines into one, with the count in front.
3. `sort -rn` sorts those lines **numerically** (`-n`) by the count at the start, **biggest first** (`-r`).
4. `head -2` keeps the top two.

> **Common mistake** Running `uniq -c` without `sort`. `uniq` only merges duplicates that are **next to each other**, so on unsorted input the same word appears several times with smaller counts.

### Worked example 2: the busiest addresses in a web log

Now the question from section 1. Here is a tiny log where each line starts with the client's address:

```bash
$ printf '10.0.0.5 GET /index.html\n10.0.0.9 GET /login\n10.0.0.5 GET /about\n10.0.0.7 GET /index.html\n10.0.0.5 POST /login\n10.0.0.9 GET /index.html\n' > access.log
$ awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
      3 10.0.0.5
      2 10.0.0.9
      1 10.0.0.7
```

```mermaid title="How the busiest-address pipeline moves data"
flowchart LR
  F["access.log"] --> A["awk: keep field 1"]
  A -->|"one address per line"| S1["sort: group equal lines"]
  S1 --> U["uniq -c: count each group"]
  U -->|"count and address"| S2["sort -rn: biggest first"]
  S2 --> H["head -3: keep the top 3"]
  H --> T["screen"]
```

`awk` splits each line on spaces and tabs, and `$1` is the first field, the address. The rest is worked example 1. On a real server, the same pipeline works on millions of lines, and `head -5` gives the top five.

### Worked example 3: which login shells are in use?

Each line of `/etc/passwd` has seven fields separated by `:`, and the 7th is the user's login shell:

```bash
$ cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn
```

On a typical Ubuntu system the biggest group is `/usr/sbin/nologin`: service accounts that are not allowed to log in. Your exact counts will differ.

### Characters with `tr`, lines with `sed`

[`tr`](/commands/tr) works on single **characters** and reads **only stdin**:

```bash
$ echo Hello | tr 'a-z' 'A-Z'
HELLO
```

- `tr -d '\r' < windows.txt > unix.txt` deletes the carriage returns that Windows puts at the end of each line.
- `tr -s ' '` squeezes runs of spaces into one, which helps before `cut -d' '`.

[`sed`](/commands/sed) works on **lines**. `sed 's/ERROR/E/' app.log` prints every line with the first `ERROR` on it replaced by `E`; add `g` to replace every occurrence on the line. The file itself is untouched unless you add `-i` (edit in place). `sed -n '5,10p' file` prints only lines 5 to 10.

> **Common mistake** `tr 'a-z' 'A-Z' file` fails with an "extra operand" error, because `tr` does not take file names. Feed it the file with redirection: `tr 'a-z' 'A-Z' < file`.

> **Try it** In the [playground](/playground), create `fruit.txt` and `access.log` with the `printf` lines above and rebuild both pipelines **one stage at a time**: run the first command alone, then add one `| command` at a time and look at what each new stage changes. Then run `cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn`.

---

## 8. Inodes, links and copies (recap)

`cp` creates a **separate file** with its own inode. A **hard link** is another name for the same inode. A **symbolic link** (symlink) is a small file that contains a path, and it **breaks** (becomes a "broken" or dangling link) if nothing exists at that path any more. `find . -xtype l` lists broken links. The full story is in [Lesson 4.2](../02-hard-links-vs-symlinks/lesson.md).

---

## 9. Tell it like this (about 45 seconds)

> "The core tools are `touch`, `mkdir`, `cp`, `mv` and `rm`. Remember `rm` has no recycle bin and `rm -rf` removes recursively without asking, so I double-check paths and guard variables with `${VAR:?}`. To read files I use `less`, `head`, `tail`, and `tail -f` to follow logs. `find` selects files by attributes like name, type, size and age, and can run a command on each with `-exec`, while `grep` searches the contents, returning matching lines, or with `-l` just the filenames. I combine tools with pipes, which carry stdout only, and redirect with `>` to overwrite, `>>` to append and `2>` for errors. For example, `sort | uniq -c | sort -rn` gives a frequency count of anything."

---

## 10. Self-test

<details>
<summary>1. <code>find</code> vs <code>grep</code>?</summary>

`find` selects files by their attributes (name, type, size, time, owner) and never reads their contents. `grep` searches the contents of files and prints the matching lines.
</details>

<details>
<summary>2. <code>grep -l</code> returns what?</summary>

The names of the files that contain at least one match, not the matching lines.
</details>

<details>
<summary>3. What does <code>rm -f</code> do?</summary>

It never prompts and ignores files that do not exist. It does not make deletion safer, and it does not bypass permissions: you still need write and execute permission on the directory.
</details>

<details>
<summary>4. <code>&gt;</code> vs <code>&gt;&gt;</code>?</summary>

`>` overwrites the file (it is emptied first). `>>` appends to the end of it.
</details>

<details>
<summary>5. How do you capture both stdout and stderr in one file?</summary>

`cmd > f 2>&1` (or `cmd &> f` in bash). The order matters: stdout must be redirected first.
</details>

<details>
<summary>6. <code>tail -f</code>?</summary>

It follows a file as it grows, printing new lines as they are written. `tail -F` follows the file by name, so it keeps working when the log is rotated and a new file appears.
</details>

<details>
<summary>7. Does <code>touch</code> erase an existing file?</summary>

No. It only updates the file's timestamps. It creates an empty file only when none exists.
</details>

<details>
<summary>8. Why does <code>sort access.log | uniq -c</code> need the <code>sort</code>?</summary>

`uniq` merges only **adjacent** identical lines. Without sorting first, the same value appears in several places and is counted in several separate groups.
</details>

<details>
<summary>9. After <code>sort data.txt &gt; data.txt</code> the file is empty. Why, and what should you run instead?</summary>

The shell sets up the redirection first, which empties `data.txt` before `sort` starts, so `sort` reads an empty file. Use `sort -o data.txt data.txt`, or write to a new file and rename it.
</details>

<details>
<summary>10. Why does <code>cmd 2&gt;&amp;1 &gt; out.txt</code> still show errors on the screen?</summary>

Redirections are applied left to right. `2>&1` points stderr at stdout's current target, which is still the screen; only afterwards does stdout move to `out.txt`. Write `cmd > out.txt 2>&1` to capture both.
</details>

## 11. Summary

Linux gives you small tools that each do one job on lines of text, joined by pipes. `touch`, `mkdir`, `cp`, `mv` and `rm` manage files: `cp` makes a separate copy, `mv` renames instantly within a filesystem, and `rm` is permanent, with `-rf` dangerous when a path or variable is wrong. `less`, `head`, `tail` and `tail -f` read files of any size. Every program has stdin, stdout and stderr: `>` overwrites, `>>` appends, `2>` redirects errors, `2>&1` merges them, and a pipe carries stdout only. `find` selects files by attributes and can `-exec` a command on each, `grep` searches contents (`-i`, `-v`, `-c`, `-l`, `-F`), and `sort | uniq -c | sort -rn` counts anything. `tr` translates characters from stdin. Copies are separate files, hard links share an inode, and symlinks hold a path.
