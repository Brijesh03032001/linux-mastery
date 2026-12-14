# Interview Prep: WSL (Q17)

## The question, word for word

> "Have you ever worked with WSL in Windows?"

**Type:** experience probe. The interviewer wants to know (a) whether you have done it and (b) whether you understand it. A yes/no answer wastes the chance. Always add substance.

**Rule:** answer **truthfully**. Pick the version that matches your real experience. Do not claim hands-on use you do not have.

---

## Answer A: if you have used WSL (fill in only true details)

> "Yes. I've used WSL 2 with Ubuntu on Windows for [development / learning / running Docker]. It runs a real Linux kernel in a lightweight VM, so I had a full Ubuntu shell with `apt` and the usual tools. A few things I learned: I kept my projects in the Linux filesystem rather than `/mnt/c` because file access across the boundary is slower, I enabled systemd through `/etc/wsl.conf`, and I limited memory through `.wslconfig`. [Add one real, specific experience.]"

## Answer B: if you have not used it, but you understand it

> "I haven't used it day to day, but I know how it works. WSL 1 translated Linux system calls to Windows. WSL 2, the default, runs a real Linux kernel in a lightweight VM that Windows manages, so it's fully compatible, and you can enable systemd through `wsl.conf`. It's mainly a convenient way to get Ubuntu on Windows for development, with Windows drives under `/mnt/c` and Linux files reachable from Windows. I'm comfortable with Ubuntu itself, so I'd pick it up quickly."

## Answer C: if you have used something similar

> "Not WSL specifically. I've used [a VM on VirtualBox / Docker Desktop / a Linux laptop / Ubuntu on a cloud instance]. I know WSL 2 runs a real Linux kernel in a lightweight VM, and I've worked with the same Ubuntu tooling inside [what you used]."

---

## Timing

A good answer here is **30 to 45 seconds**. This is not a lecture topic unless the interviewer follows up.

---

## Follow-up questions and answers

**Q. What is the difference between WSL 1 and WSL 2?**
WSL 1 is a translation layer from Linux system calls to the Windows NT kernel, with no Linux kernel. WSL 2 runs a real Linux kernel in a lightweight VM. WSL 2 has full system-call compatibility and fast Linux filesystem I/O. WSL 1 is faster on Windows files.

**Q. Is WSL 2 a virtual machine?**
Yes, a lightweight utility VM that Windows manages and that starts in about a second. All installed distros share its Linux kernel.

**Q. Where are the files of a WSL 2 distro stored?**
In a virtual disk image (`ext4.vhdx`) on the Windows side. From Windows you can reach them at `\\wsl.localhost\<distro>`.

**Q. How do Windows files appear in WSL?**
Under `/mnt/c`, `/mnt/d` and so on, mounted by DrvFs. Convenient but slower in WSL 2.

**Q. How do you enable systemd in WSL?**
Set `systemd=true` under `[boot]` in `/etc/wsl.conf`, then `wsl --shutdown` and restart. It needs a recent WSL version.

**Q. What do `wsl.conf` and `.wslconfig` do?**
`/etc/wsl.conf` is per-distro: automount, network, interop, default user, boot options. `%UserProfile%\.wslconfig` is global for the WSL 2 VM: memory, processors, swap, networking mode and a custom kernel.

**Q. How does networking work in WSL 2?**
NAT by default, with `localhost` forwarding. A mirrored mode on Windows 11 22H2 and later shares the host's interfaces.

**Q. What is WSL good for?**
Development for Linux targets, learning Linux, Docker and Kubernetes tooling, using Linux-only tools, GPU-based ML work.

**Q. What are its limitations?**
Microsoft's kernel rather than the distribution's, no normal boot process, slower `/mnt/c`, NAT networking for inbound access, memory use by the VM, and it is not meant for production servers.

**Q. How does WSL relate to Docker Desktop?**
Docker Desktop can use WSL 2 as its backend, running the Linux VM and containers there, instead of a separate Hyper-V VM.

**Q. How is WSL different from a normal VM?**
It is created and managed by Windows with almost no setup, starts in about a second, integrates with the Windows file system and terminal, and uses a Microsoft-provided kernel.

**Q. How would you reset a broken distro?**
`wsl --terminate`, `wsl --export` to back up, and `wsl --unregister` to remove (this deletes its data), then reinstall. Always export first.

---

## Traps to avoid

| Trap                         | Say this instead                                                     |
| ---------------------------- | -------------------------------------------------------------------- |
| "Yes." and nothing else      | Add substance in one or two sentences                                |
| Claiming experience you lack | Use Answer B or C. A truthful answer with understanding is respected |
| "WSL is an emulator."        | "WSL 2 runs a real Linux kernel in a lightweight VM."                |
| Not knowing WSL 1 vs 2       | The one distinction every interviewer expects                        |

## If you blank out

> "WSL lets you run Linux on Windows. WSL 2 does it with a real Linux kernel in a lightweight VM."

## Delivery notes

- Keep it short and honest. The interviewer is judging honesty and understanding together.
- If you choose Answer B, finish with a link to your real Ubuntu experience.
