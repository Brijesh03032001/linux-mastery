---
name: awk
category: Transforming text
summary: Process text line by line as fields, to print columns, filter rows and compute totals.
synopsis: mawk [-W option] [-F value] [-v var=value] [--] 'program text' [file ...]
package: mawk (the default awk on Ubuntu) or gawk
level: intermediate
related: cut, sed, grep, sort, uniq
lessons: files-permissions-storage/files-and-text-tools
tags: fields, columns, report, scripting
aliases: mawk, gawk
---

## In one sentence

`awk` splits every line into **fields** and runs small `pattern { action }` rules on them, which makes
it the tool for columns, filters and totals.

## How to think about it

`awk` reads its input one line at a time. Each line is a **record**, split into **fields** named `$1`,
`$2`, `$3`... (`$0` is the whole line). By default fields are separated by any run of spaces or tabs,
so aligned columns work naturally.

A program is a list of rules:

```text
pattern { action }

$3 > 100      { print $1 }      for lines whose 3rd field is over 100, print the 1st field
/ERROR/       { print NR, $0 }  for lines containing ERROR, print the line number and the line
              { print $2 }      no pattern: run for every line
BEGIN { ... }   END { ... }     run once before the first line / after the last one
```

| Built-in variable | Holds                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `NR`              | The number of the current line (record)                                                     |
| `NF`              | The number of fields on this line, so `$NF` is the last field                               |
| `FS`              | The input field separator (set it with `-F`)                                                |
| `OFS`             | The output separator placed between items joined by a comma in `print` (a space by default) |

> **Key idea** Always put the program in **single quotes**. `$1` means "field 1" to `awk`, but inside
> double quotes the shell would replace it with its own `$1` first.

## Options you will actually use

| Option          | What it does                                                            |
| --------------- | ----------------------------------------------------------------------- |
| `-F SEP`        | Use `SEP` as the field separator, such as `-F:` or `-F,`                |
| `-v NAME=VALUE` | Set an `awk` variable before the program starts, such as `-v limit=100` |
| `-f FILE`       | Read the program from a file instead of the command line                |
| `-W version`    | Show which `awk` you are running (mawk or gawk)                         |

## Examples

### Print one column

```bash
$ awk '{print $1}' access.log
```

In a web server's access log, the first field of each line is the client's IP address, so this prints
one address per request.

### Use another separator and print several fields

```bash
$ awk -F: '{print $1, $7}' /etc/passwd | head -n 3
root /bin/bash
daemon /usr/sbin/nologin
bin /usr/sbin/nologin
```

The comma in `print` inserts a space (the `OFS`) between the items.

### Filter rows by a number

```bash
$ awk -F: '$3 >= 1000 && $3 < 65534 {print $1}' /etc/passwd
ana
```

Regular user accounts start at user ID 1000 on Ubuntu; 65534 is `nobody`, which is excluded. Your
list of names will differ.

### Add up a column

```bash
$ cat scores.txt
ana 91
sam 78
lee 85
$ awk '{sum += $2} END {print sum, sum/NR}' scores.txt
254 84.6667
```

`sum` grows on every line; `END` runs once at the end, when `NR` is the number of lines read.

### Print matching lines with their numbers

```bash
$ awk '/ERROR/ {print NR": "$0}' app.log
2: ERROR disk full
```

A pattern between slashes is a regular expression tested against the whole line.

### Count occurrences per value

```bash
$ awk '{count[$1]++} END {for (ip in count) print count[ip], ip}' access.log | sort -rn | head -n 5
```

`count` is an array indexed by IP address. The `for ... in` loop visits the keys in no particular
order, so `sort -rn` ranks the result.

## Common mistakes

- **Double quotes around the program.** `awk "{print $1}"` lets the shell expand `$1` (usually to
  nothing), so `awk` receives `{print }` and prints whole lines.
- **Leaving out the comma.** `print $1 $2` glues the fields together (`ana91`); `print $1, $2` separates
  them with a space.
- **Using `cut` thinking for spaces.** `awk` treats any run of blanks as one separator, which is
  usually what you want for aligned output. With `-F' '` it does the same; to split on every single
  space, use `-F'[ ]'`.
- **Using gawk-only features on Ubuntu.** Ubuntu's `awk` is mawk. Features such as `gensub()` or
  `-i inplace` need `gawk` (`sudo apt install gawk`).

> **Try it** In the [playground](/playground), run `awk -F: '{print $1}' /etc/passwd`, then
> `awk -F: '{print $1, $7}' /etc/passwd`, then `awk -F: '$3 >= 1000 {print $1}' /etc/passwd`.

## Good to know

- `awk 'NR==5'` prints line 5, and `awk 'NF'` prints only non-blank lines (a line with zero fields,
  empty or only spaces and tabs, counts as false).
- `printf` works as in C: `awk '{printf "%-10s %5d\n", $1, $2}'` makes aligned columns.
- For a one-off column, [`cut`](/commands/cut) is simpler; for arithmetic, conditions or reports,
  `awk` is the better tool.
