# Cheat Sheet: Files, Searching and Text Tools

## Files
`touch f` (create / update time) · `mkdir -p a/b` · `rmdir` (empty only) · `cp -a` · `mv` (rename; copy+delete across filesystems) · `rm -rf` (**no recycle bin**; guard variables with `${V:?}`).

## View
`cat`, `less` (`/`, `n`, `G`, `q`), `head -n`, `tail -n`, **`tail -f` / `-F`**, `nl`, `wc -l`, `file`, `stat`.

## find (attributes)
`-name '*.log'` (quote) · `-iname` · `-type f|d|l` · `-size +100M` · `-mtime -1` · `-user` · `-perm` · `-exec cmd {} \;` · `-delete` · `-print0 | xargs -0` · `-xtype l` (broken links).

## grep (contents)
`-i` ignore case · `-r` recurse · `-n` line numbers · **`-l` filenames only** · `-c` count · `-v` invert · **`-F` fixed string** · `-E` regex · `-w` word.

## Redirection

| | Meaning |
|---|---|
| `\|` | stdout to next stdin |
| `>` / `>>` | overwrite / append |
| `2>` | stderr to file |
| `> f 2>&1` | both to file |
| `<` | stdin from file |

## Text tools
`sort -u`, `uniq -c`, `cut -d, -f2`, `tr 'a-z' 'A-Z'` / `tr -d '\r'`, `sed 's/a/b/g'`, `awk '{print $1}'`, `tee`.
Top IPs: `awk '{print $1}' log | sort | uniq -c | sort -rn | head -5`.

## Links
`cp` = new inode. Hard link = same inode. Symlink = path, breaks if target gone (Lesson 4.2).
