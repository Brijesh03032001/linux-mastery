# Cheat Sheet: "Permission denied" on a Script (Q7)

## The answer in one line

**No execute bit. New files start at 666 and the umask switches bits off (022 gives 644). Fix: `chmod +x fo.sh`, run `./fo.sh`.**

![Diagnosis flow](diagrams/diagnosis-tree.png)

## Reading permissions

```text
-rw-r--r--   type, then owner (rw-), group (r--), others (r--)
```

| Bit | Value | On a file       | On a directory                          |
| --- | ----- | --------------- | --------------------------------------- |
| r   | 4     | Read contents   | List names                              |
| w   | 2     | Change contents | Create, delete, rename entries (with x) |
| x   | 1     | Execute         | Pass through (traverse)                 |

| Mode  | Letters     | Typical use                    |
| ----- | ----------- | ------------------------------ |
| `755` | `rwxr-xr-x` | Shared script or program       |
| `700` | `rwx------` | Private script                 |
| `644` | `rw-r--r--` | Ordinary file (umask 022)      |
| `664` | `rw-rw-r--` | Ordinary file (umask 002)      |
| `640` | `rw-r-----` | Group may read, others nothing |

The kernel applies **one** class only: owner, else group, else others. Root needs at least one `x` bit to execute.

## Fix options

| Command                               | Effect                                                      |
| ------------------------------------- | ----------------------------------------------------------- |
| [`chmod`](/commands/chmod) `+x fo.sh` | Add x for all (except bits the umask blocks)                |
| `chmod u+x fo.sh`                     | Add x for the owner only                                    |
| `chmod 755 fo.sh`                     | Set `rwxr-xr-x` exactly                                     |
| `bash fo.sh`                          | Needs only **read**. Works on `noexec`. Ignores the shebang |

## Checks in order

| #   | Question                            | Command                                          |
| --- | ----------------------------------- | ------------------------------------------------ |
| 1   | **x** for your class?               | `ls -l fo.sh`                                    |
| 2   | **r** too? Scripts need **r and x** | `ls -l fo.sh`                                    |
| 3   | Every parent directory has **x**?   | [`namei`](/commands/namei) `-l /full/path/fo.sh` |
| 4   | **`noexec`** mount?                 | [`findmnt`](/commands/findmnt) `-T fo.sh`        |
| 5   | **AppArmor** or SELinux?            | `dmesg`, `journalctl -k`, audit log              |
| 6   | ACL or owner?                       | [`getfacl`](/commands/getfacl) `fo.sh`           |

## Errors

| Bash prints                                            | Meaning                                                   |
| ------------------------------------------------------ | --------------------------------------------------------- |
| `Permission denied`                                    | Kernel refused (EACCES)                                   |
| `command not found`                                    | Not found by lookup. Use `./`                             |
| `No such file or directory`                            | Wrong path                                                |
| `/bin/bsh: bad interpreter: No such file or directory` | Shebang names a missing program                           |
| `/bin/bash^M: bad interpreter`                         | CRLF line endings: `sed -i 's/\r$//' fo.sh` or `dos2unix` |
| `cannot execute binary file: Exec format error`        | Binary for another architecture                           |

## Facts

- `./` skips the `PATH` search. The current directory is not in `PATH`.
- **Shebang** `#!/bin/bash`: the kernel starts that interpreter with the script's path.
- No shebang: Bash falls back to running it itself; other callers get `Exec format error` or dash.
- Setuid is **ignored on scripts** on Linux.
- Umask: 022 gives 644 files and 755 directories. 002 (many Ubuntu user accounts) gives 664 and 775.
- Deleting a file depends on the **directory** (w + x), not the file.
- `chmod 777` is rarely right.

## Four-beat narration

1. Likely cause: no execute bit (666, umask removes bits)
2. Confirm: `ls -l`
3. Fix: `chmod +x`, `./fo.sh`, shebang, or `bash fo.sh`
4. Deeper: read bit, directories, `noexec`, AppArmor

## Do not say

- "Just use sudo." (With no `x` bit, even root cannot execute it.)
- "chmod 777."
