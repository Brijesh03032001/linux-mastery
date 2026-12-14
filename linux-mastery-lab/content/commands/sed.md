---
name: sed
category: Transforming text
summary: Edit text as it streams past, applying substitutions, deletions and other commands to each line.
synopsis: sed [OPTION]... {script-only-if-no-other-script} [input-file]...
package: sed
level: intermediate
related: grep, awk, tr, cut
lessons: files-permissions-storage/files-and-text-tools, processes-and-environment/script-permission-denied
tags: stream editor, substitute, regex, in-place
---

## In one sentence

`sed` ("stream editor") applies a small **script** of editing commands to every line of its input and
prints the result.

## How to think about it

`sed` never opens the file in an editor. It runs a loop:

```mermaid title="The sed cycle, once per input line"
flowchart LR
  R["Read the next line into the pattern space"] --> S["Run the script on it: s, d, p ..."]
  S --> P["Print the pattern space (unless -n)"]
  P --> R
```

The **pattern space** is `sed`'s working copy of the current line. Each command in the script can be
limited to some lines by an **address**:

| Script        | Means                                                           |
| ------------- | --------------------------------------------------------------- |
| `s/old/new/`  | Replace the first `old` on each line with `new`                 |
| `s/old/new/g` | Replace every `old` on each line (**g**lobal)                   |
| `3d`          | Delete line 3                                                   |
| `/^#/d`       | Delete every line that starts with `#`                          |
| `-n '2,4p'`   | Print only lines 2 to 4 (`-n` turns off the automatic printing) |
| `$p`          | `$` is the last line                                            |

By default the input file is not touched: the edited text goes to standard output. Only `-i` writes the
result back into the file.

> **Key idea** Run your `sed` command without `-i` first and read the output. When it is right, add
> `-i` (better, `-i.bak` to keep a backup).

## Options you will actually use

| Option      | What it does                                                                   |
| ----------- | ------------------------------------------------------------------------------ |
| `-n`        | Do not print each line automatically; print only what `p` asks for             |
| `-i`        | Edit the file in place (`-i.bak` keeps the original as `FILE.bak`)             |
| `-E`        | Use extended regular expressions: `+`, `?`, `\|` and `( )` without backslashes |
| `-e SCRIPT` | Add a script; repeat it to run several commands in order                       |
| `-f FILE`   | Read the script from a file                                                    |

## Examples

### Replace the first match, or every match

```bash
$ echo 'one one one' | sed 's/one/two/'
two one one
$ echo 'one one one' | sed 's/one/two/g'
two two two
```

Without `g`, only the first match on each line changes.

### Print a range of lines

```bash
$ sed -n '2,4p' /etc/passwd
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
bin:x:2:2:bin:/bin:/usr/sbin/nologin
sys:x:3:3:sys:/dev:/usr/sbin/nologin
```

`-n` silences the normal output, and `2,4p` prints lines 2 to 4.

### Show a configuration file without comments and blank lines

```bash
$ sed -e '/^#/d' -e '/^$/d' /etc/ssh/sshd_config
```

Two delete commands: lines starting with `#`, and empty lines. What is left are the settings that are
actually active.

### Change a setting in place, with a backup

```bash
$ sed -i.bak 's/^port=80$/port=8080/' app.conf
```

`app.conf` is rewritten and the original is kept as `app.conf.bak`. The `^` and `$` anchors make sure
only a line that is exactly `port=80` changes.

### Use another delimiter for paths

```bash
$ sed 's|/usr/local|/opt|g' paths.txt
```

Any character can follow `s`. Using `|` avoids escaping every `/` in the paths.

### Fix a script with Windows line endings

```bash
$ sed -i 's/\r$//' fo.sh
```

Deletes the carriage return at the end of each line, which cures the `bad interpreter` error.

### Swap two words with groups

```bash
$ echo 'Ana Silva' | sed -E 's/(\w+) (\w+)/\2, \1/'
Silva, Ana
```

`( )` captures text, and `\1` and `\2` put the captured pieces back in a new order.

## Common mistakes

- **Using `p` without `-n`.** `sed '2p' file` prints every line and line 2 twice. Add `-n`.
- **Double quotes around the script.** In `sed "s/cost: $5/cost: $6/"` the shell replaces `$5` and
  `$6` (usually with nothing) before `sed` runs. Use single quotes unless you mean to insert a shell
  variable.
- **Slashes inside the pattern.** `s//usr/local//opt/` confuses `sed`. Change the delimiter:
  `s|/usr/local|/opt|`.
- **`-i` on a symbolic link.** GNU `sed -i` writes a new file and renames it over the name, so the link
  is replaced by a regular file. Add `--follow-symlinks` to edit the target instead.
- **Copying `-i` from macOS.** macOS `sed` needs `-i ''`; GNU `sed` on Linux takes `-i` or `-i.bak`.

> **Try it** In the [playground](/playground), run `cp /etc/hosts myhosts`, then
> `sed 's/localhost/LOCAL/' myhosts` (the file is unchanged), `sed -n '1,2p' myhosts`,
> `sed '/^#/d' myhosts`, and finally `sed -i 's/localhost/LOCAL/' myhosts` and `cat myhosts`.

## Good to know

- `sed -i` writes a new file and renames it over the old name, so the inode number changes. Other hard
  links to the old file keep the old contents.
- A substitution can be limited to matching lines: `sed '/^server/s/80/8080/'` changes `80` only on lines
  that start with `server`.
- When the job is about columns rather than patterns, [`awk`](/commands/awk) is usually clearer.
