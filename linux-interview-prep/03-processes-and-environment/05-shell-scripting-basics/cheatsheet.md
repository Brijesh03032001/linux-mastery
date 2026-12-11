# Cheat Sheet: Shell Scripting Basics

## Skeleton
```bash
#!/bin/bash
set -euo pipefail
name="${1:-world}"
for f in *.txt; do [ -e "$f" ] || continue; done
if [ "$#" -gt 0 ]; then echo "hi $name"; fi
greet() { echo "got $1"; }
```

## Running

| How | Needs | Runs in |
|---|---|---|
| `./s.sh` | x bit + shebang | child |
| `bash s.sh` | r only | child |
| `source s.sh` / `. s.sh` | r | **current shell** |

## Variables
`name=v` (no spaces) · `$name` · `${n:-def}` · `${#n}` length · `$1 $# "$@" $0 $?` · `$(cmd)` · `$((a+b))`.

## Quoting
`'literal'` · `"expand but one word"` · unquoted = **split + glob**. Always `"$var"`, `"$@"`.

## Tests
`-f -d -e -r -w -x -z -n` · numeric `-eq -ne -lt -gt` · string `= !=` · `[[ ]]` Bash.

## Flow
`if/elif/else/fi` · `case` · `for` · `while read -r` · `&&` `||` `;` · exit 0 = success.

## Redirection
`>` overwrite · `>>` append · `2>` · `2>&1` · `|` · `<`.

## Safety
`set -euo pipefail` (`-e` has exceptions) · `mktemp` + `trap ... EXIT` · `${dir:?}` before `rm -rf` · `bash -n`, `bash -x`, `shellcheck`.

## sh vs bash
Ubuntu `/bin/sh` = **dash**. `[[ ]]`, arrays, `${v//a/b}` need `#!/bin/bash`.
