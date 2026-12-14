# Cheat Sheet: WSL (Q17)

## The answer in one line

**WSL runs a real Linux environment on Windows. WSL 2 (default) runs a real Linux kernel in a lightweight VM that Windows manages.**

![WSL architecture](diagrams/wsl-architecture.png)

## WSL 1 vs WSL 2

|                  | WSL 1                                 | WSL 2                                     |
| ---------------- | ------------------------------------- | ----------------------------------------- |
| Kernel           | None (translates syscalls to Windows) | **Real Linux kernel** (Microsoft's)       |
| Tech             | Emulation layer                       | Lightweight utility VM (Hyper-V platform) |
| Compatibility    | Partial                               | **Full** (Docker, systemd)                |
| Linux-file speed | Slower                                | **Fast** (ext4 in `.vhdx`)                |
| `/mnt/c` speed   | Faster                                | Slower (crosses the VM boundary)          |
| `uname -r`       | n/a                                   | Contains `microsoft-standard-WSL2`        |

## Files

| Direction               | Path                                         |
| ----------------------- | -------------------------------------------- |
| Linux to Windows drives | `/mnt/c`, `/mnt/d` (DrvFs)                   |
| Windows to Linux files  | `\\wsl.localhost\Ubuntu\...`                 |
| Best practice           | Keep projects **inside Linux** (`~/project`) |

## Commands (Windows side)

| Command                         | Does                                                    |
| ------------------------------- | ------------------------------------------------------- |
| `wsl --install`                 | Install WSL and a distro                                |
| `wsl --list --verbose`          | Distros, state, version                                 |
| `wsl --set-version <d> 2`       | Convert to WSL 2                                        |
| `wsl --shutdown`                | Stop the VM (apply config changes)                      |
| `wsl --terminate <d>`           | Stop one distro                                         |
| `wsl --export` / `--unregister` | Back up / delete a distro (unregister deletes its data) |

## Commands (inside the distro)

| Command            | Shows                               |
| ------------------ | ----------------------------------- |
| `uname -r`         | Microsoft's kernel release          |
| `ps -p 1 -o comm=` | `systemd` if systemd is PID 1       |
| `explorer.exe .`   | Opens the current folder in Windows |

## Configuration

| File                       | Where         | Scope                                                                    |
| -------------------------- | ------------- | ------------------------------------------------------------------------ |
| `/etc/wsl.conf`            | In the distro | `[automount]`, `[network]`, `[interop]`, `[user]`, `[boot]`              |
| `%UserProfile%\.wslconfig` | Windows       | `[wsl2]`: memory (default 50%), processors, swap, networkingMode, kernel |

**systemd:** `[boot]` / `systemd=true` in `/etc/wsl.conf`, then `wsl --shutdown`. Config changes need a full VM stop.

## Networking

NAT by default with `localhost` forwarding. `mirrored` mode on Windows 11 22H2+.

## Uses and limits

| Uses                          | Limits                               |
| ----------------------------- | ------------------------------------ |
| Development for Linux targets | Microsoft's kernel, not the distro's |
| Learning Linux                | No normal boot                       |
| Docker Desktop backend        | Slow `/mnt/c` for many small files   |
| Linux-only tools              | NAT complicates inbound connections  |
| GPU compute / ML              | VM holds memory; not for production  |

## Honest-answer tiers

Used it: say what you did and one real detail. Know it: explain WSL 2 and link to your Ubuntu experience. Similar: name what you used.

## Do not say

- "WSL is an emulator."
- Anything you have not done.
