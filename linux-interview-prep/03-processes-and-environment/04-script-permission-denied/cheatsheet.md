# Cheat Sheet: "Permission denied" on a Script (Q7)

## The answer in one line
**No execute bit. New files are 666 minus umask = 644. Fix: `chmod +x fo.sh`, run `./fo.sh`.**

![Diagnosis flow](diagrams/diagnosis-tree.png)

## Reading permissions

```
-rw-r--r--   file type, then owner, group, others
```

| Bit | Value | File | Directory |
|---|---|---|---|
| r | 4 | read contents | list names |
| w | 2 | change contents | create, delete, rename entries |
| x | 1 | execute | pass through (traverse) |

Examples: `755` = `rwxr-xr-x`. `644` = `rw-r--r--`. `700` = `rwx------`. `640` = `rw-r-----`.
Kernel applies **one** class only: owner, else group, else others.

## Fix options

| Command | Effect |
|---|---|
| `chmod +x fo.sh` | Add x for all (umask applies) |
| `chmod u+x fo.sh` | Add x for owner only |
| `chmod 755 fo.sh` | Set `rwxr-xr-x` |
| `bash fo.sh` | Needs only **read**. Works on `noexec`. Ignores shebang |

## Checks in order
1. **x** for your class? (`ls -l`)
2. **r** too? Scripts need **r and x**
3. Parent directories have **x**? (`namei -l path`)
4. **`noexec`** mount? (`findmnt -T file`)
5. **AppArmor** or SELinux? (`dmesg`, audit log)
6. ACL, owner (`getfacl`)

## Errors

| Message | Meaning |
|---|---|
| `Permission denied` | Kernel refused (EACCES) |
| `command not found` | Not on `PATH`. Use `./` |
| `bad interpreter: ... ^M` | CRLF line endings. `dos2unix` |
| `bad interpreter: No such file` | Shebang path wrong |
| `Exec format error` | Wrong architecture or not executable code |

## Facts
- `./` skips the `PATH` search. Current directory is not in `PATH`.
- **Shebang** `#!/bin/bash`: the kernel starts that interpreter with the script path.
- Setuid is **ignored on scripts** on Linux.
- Default umask: 022 (644 files, 755 dirs). 002 on many Ubuntu user accounts (664).
- `chmod 777` is rarely right.

## Four-beat narration
1. Likely cause: no execute bit (666 minus umask)
2. Confirm: `ls -l`
3. Fix: `chmod +x`, `./fo.sh`, shebang, or `bash fo.sh`
4. Deeper: read bit, directories, `noexec`, AppArmor

## Do not say
- "Just use sudo."
- "chmod 777."
