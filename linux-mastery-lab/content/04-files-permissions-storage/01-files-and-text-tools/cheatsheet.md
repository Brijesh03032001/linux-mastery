# Cheat Sheet: Files, Searching and Text Tools

## Files

| Command                                | Meaning                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `touch f`                              | Create empty file, or update timestamps (never erases)                      |
| `mkdir -p a/b/c`                       | Create directory and any missing parents                                    |
| `rmdir d`                              | Remove an **empty** directory only                                          |
| `cp a b` · `cp -r d1 d2` · `cp -a`     | Copy (new inode) · recursive · archive: keep permissions, times, symlinks   |
| `mv a b`                               | Rename/move. Same filesystem: instant. Across filesystems: copy then delete |
| `cp -i`, `mv -i`                       | Ask before overwriting (default is to overwrite silently)                   |
| `rm f` · `rm -r d` · `rm -i` · `rm -I` | Remove (**no recycle bin**) · recursive · ask each · ask once               |
| `rm -f`                                | No prompts, ignore missing files. **Not** more power, **not** safer         |
| `rm -rf "${DIR:?}"/*`                  | Guard: stops if `DIR` is unset or empty (`"$DIR"/*` would become `/*`)      |

## View

| Command                         | Meaning                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `cat f` · `cat -n f`            | Print small file · with line numbers                                                  |
| `less f`                        | Pager: Space/`b` page, `/word` search, `n`/`N` next/prev, `g`/`G` start/end, `q` quit |
| `head -n 5 f` · `tail -n 5 f`   | First / last lines (default 10)                                                       |
| `tail -f f` · `tail -F f`       | Follow new lines · follow by name, survives log rotation                              |
| `nl f` · `wc -l f` (`-w`, `-c`) | Number lines · count lines (words, bytes)                                             |
| `file f` · `stat f`             | What kind of data · inode details (size, owner, inode number, times)                  |

## Redirection and pipes

| Syntax                        | Meaning                                                                     |
| ----------------------------- | --------------------------------------------------------------------------- |
| stdin 0 · stdout 1 · stderr 2 | The three standard streams (file descriptors)                               |
| `cmd1 \| cmd2`                | stdout of `cmd1` into stdin of `cmd2` (**stdout only**)                     |
| `> f` / `>> f`                | stdout to file: overwrite / append                                          |
| `2> f` · `2> /dev/null`       | stderr to file · discard errors                                             |
| `> f 2>&1` · `&> f`           | Both streams to `f` (**order matters**: `2>&1 > f` leaves errors on screen) |
| `cmd 2>&1 \| less`            | Send errors through the pipe too                                            |
| `< f`                         | stdin from file                                                             |
| `\| tee f` · `\| sudo tee f`  | Copy stream to a file and pass it on · write a root-owned file              |

Traps: `sort f > f` empties `f` (use `sort -o f f`). `sudo echo x > /etc/f` fails: your shell does the redirect.

## find (attributes, not contents)

| Expression                              | Meaning                                                    |
| --------------------------------------- | ---------------------------------------------------------- |
| `find DIR TESTS ACTION`                 | Walk the tree below `DIR`, test each entry, act on matches |
| `-name '*.log'` · `-iname`              | Name pattern (**quote it**) · ignore case                  |
| `-type f` · `d` · `l`                   | Regular file · directory · symlink                         |
| `-size +100M`                           | Larger than 100 MiB                                        |
| `-mtime -1` · `-mtime +7` · `-mmin -30` | Changed < 24 h ago · 8+ days ago · last 30 min             |
| `-user u` · `-perm -u+x`                | Owner · permission bits                                    |
| `-xtype l`                              | Broken symlinks                                            |
| `-o` · `!` · `\( \)`                    | OR · NOT · grouping (tests side by side = AND)             |
| `-exec cmd {} \;` · `-exec cmd {} +`    | Run per file · run with many files at once                 |
| `-delete`                               | Delete matches. **Put it last**; test without it first     |
| `-print0 \| xargs -0 cmd`               | Pass names safely (spaces, newlines)                       |

## grep (contents)

| Option                          | Meaning                                                 |
| ------------------------------- | ------------------------------------------------------- |
| `grep 'pat' f`                  | Print matching **lines** (case sensitive, regex)        |
| `-i` · `-v` · `-w`              | Ignore case · invert · whole words                      |
| `-n` · `-c`                     | Line numbers · count matching lines per file            |
| **`-l`**                        | **Filenames only**                                      |
| `-r`                            | Recurse into directories (`grep -rl ERROR /var/log`)    |
| **`-F`** · `-E`                 | **Fixed string** (no regex) · extended regex (`'A\|B'`) |
| `^` · `$` · `.` · `*` · `[0-9]` | Start · end · any char · repeat previous · one digit    |

## Text tools

| Tool                                          | Meaning                                                        |
| --------------------------------------------- | -------------------------------------------------------------- |
| `sort` (`-n`, `-r`, `-h`, `-u`, `-t: -k3`)    | Sort lines: numeric, reverse, human sizes, unique, by field    |
| `uniq -c`                                     | Count **adjacent** duplicates (**sort first**)                 |
| `cut -d: -f1,7`                               | Pick fields by separator                                       |
| `tr 'a-z' 'A-Z'` · `tr -d '\r'` · `tr -s ' '` | Translate · delete · squeeze characters (**stdin only**)       |
| `sed 's/old/new/g'` · `sed -n '5,10p'`        | Substitute (file unchanged without `-i`) · print lines 5 to 10 |
| `awk '{print $1}'` · `awk -F:`                | Print field 1 (whitespace split) · set separator               |
| `xargs`                                       | Turn input lines into arguments                                |

Frequency count: `sort | uniq -c | sort -rn | head`. Top IPs: `awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5`.

## Links

| Kind                  | Meaning                                                           |
| --------------------- | ----------------------------------------------------------------- |
| `cp`                  | Separate file, new inode                                          |
| Hard link (`ln a b`)  | Another name, same inode                                          |
| Symlink (`ln -s a b`) | Small file holding a path; breaks if the target goes (Lesson 4.2) |
