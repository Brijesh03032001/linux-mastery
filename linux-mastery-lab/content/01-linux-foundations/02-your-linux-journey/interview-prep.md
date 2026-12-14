# Interview Prep: Your Linux Journey (Q1)

## The question, word for word

> "Can you tell me how your journey with Linux started and what experience you have with Ubuntu itself?"

**Type:** personal, open. It sets the tone. The interviewer will build follow-ups from whatever you say.

**Status:** the templates below are generic and contain no claim about anyone. A finished, personal answer is kept in a private file (`my-answer.private.md`), which is never published. The technical follow-ups at the end of this page are answered in Lesson 1.4, section 10.

---

## Template: 60 seconds

> "I first used Linux **[when]** when **[why]**. **[One sentence on the beginning.]**
>
> Since then I've **[two specific things you did]**. For example, **[one concrete story and what you learned]**.
>
> With Ubuntu specifically, I've used **[releases and form]**, mostly for **[what]**, and I'm comfortable with **[two or three real skills]**.
>
> I'm interested in this role because **[true reason]**, and I'm currently **[what you are learning]**."

## Template: if your experience is limited

> "My experience with Linux is **[at an early stage / mostly academic / mostly on VMs]**, but I've been building it deliberately. I started **[how]**, and so far I've **[specific things]**. I've been using Ubuntu on **[form]**, practising **[skills]**. I've also been studying how the kernel, memory, systemd, SSH and containers work, so I'm comfortable explaining the concepts, and I learn quickly by doing. This role interests me because **[true reason]**."

---

## Delivery rules

| Rule                            | Why                            |
| ------------------------------- | ------------------------------ |
| 60 to 90 seconds                | Longer loses the listener      |
| One specific example            | Specifics are believable       |
| Only things you can discuss     | They will follow up on them    |
| Warm and natural tone           | The first answer sets the mood |
| End with a reason and direction | Connects to the role           |
| Do not rush                     | Nerves speed people up         |

---

## Likely follow-ups (prepare the ones that match your answer)

**Q. Which Ubuntu versions have you used, and what is an LTS?**
Name releases you have really used. LTS means Long-Term Support: a release maintained for an extended period, five years standard, with more through Ubuntu Pro. LTS releases come every two years, in April, and are the usual choice for servers.

**Q. What do you use Ubuntu for day to day?**
Answer with real tasks. If it is mostly the command line, say which tasks.

**Q. Tell me about a problem you solved on Linux.**
Use a true example. Structure: what was wrong, how you investigated (what you looked at), what the cause was, how you fixed it, what you learned.

**Q. How do you install software on Ubuntu?**
`apt` for packages from the repositories (`apt update`, then `apt install`), `dpkg` for local `.deb` files, `snap` for snaps. (Lessons 5.2, 5.3.)

**Q. How do you find out what's wrong when a service fails?**
`systemctl status`, `journalctl -u service`, check configuration and permissions, then fix and restart. (Lesson 6.1.)

**Q. What Linux commands do you use most?**
Name real ones: `ls`, `cd`, `cat`, `grep`, `find`, `ssh`, `systemctl`, `journalctl`, `ps`, `top`, `df`, `chmod`.

**Q. Have you contributed to open source?**
Answer honestly. If not: "Not yet. I've been reading [projects], and I'd like to start with documentation or small bug fixes."

**Q. Why Ubuntu or Canonical?**
A true, specific reason: Ubuntu's presence in cloud and server, open-source mission, snaps, LTS model, the community.

**Q. What do you want to learn next?**
A specific, believable direction: for example systemd internals, networking, containers and LXD, or Kubernetes.

---

## Technical follow-ups a Linux story can trigger

Prepare the ones that match what you actually mention. Each answer is deliberately short. The full explanation is in Lesson 1.4, section 10.

**Q. A service keeps failing. How do you investigate?** (10.1)
`systemctl status` to see how it ended, then `journalctl -u NAME -b` to read the history. Count which error repeats. Check the exit line: `203/EXEC` means systemd could not run the program (path, execute bit); any status in the 200s means systemd itself failed while preparing to start it, so the program never ran. Check the service user's permissions along the whole path with `namei -l`. Fix the root cause, then confirm the failures stop recurring. `Restart=on-failure` is a safety net, not a fix.

**Q. Why should a script exit non-zero on failure?** (10.2)
Other tools, such as `&&`, CI and systemd, decide success from the exit code. A script that prints an error but exits 0 looks like a success.

**Q. What is epoll, and why use it?** (10.3)
A Linux mechanism where you register sockets once and the kernel reports only the ready ones. One thread can serve many clients without blocking, and it scales better than `select` or `poll`, which rescan the whole list.

**Q. Level-triggered versus edge-triggered?** (10.3)
Level: you are told whenever data is still available. Edge: you are told only when something new arrives, so you must read until `EAGAIN` or you can hang with unread data.

**Q. Why can one TCP read return half a message?** (10.3)
TCP is a byte stream with no message boundaries. Keep a buffer per client and parse only complete messages.

**Q. If the server restarts correctly after `kill -9`, is the data durable?** (10.4)
No. It shows that saved state is recovered after a process death. Power loss needs `fsync`, and writes after the last save, or an interrupted save, are not covered.

**Q. What does strict snap confinement mean?** (10.5)
The snap is sandboxed by AppArmor, seccomp and namespaces. It reaches resources only through interfaces (plugs connected to slots). Classic confinement is full access. Devmode logs violations instead of blocking them.

**Q. What does `signed-by` do?** (10.5)
It ties a signing key file to one repository, instead of adding the key to the global keyring, where it could vouch for any repository.

**Q. Why test an install, upgrade and removal on two LTS releases?** (10.6)
Library and tool versions differ between releases (glibc, OpenSSL, Python, systemd), so a package that works on one can fail on another.

**Q. `apt remove` versus `apt purge`?** (10.6)
Remove deletes the program and keeps its config files. Purge removes the config too.

**Q. QEMU versus KVM?** (10.7)
QEMU emulates machines or runs foreign-architecture programs. KVM is the kernel feature that lets QEMU use hardware virtualisation for near-native speed, but only when the guest and host architectures match.

---

## What to avoid

| Avoid                                        | Why                                          |
| -------------------------------------------- | -------------------------------------------- |
| Inventing experience                         | Follow-ups will expose it, and trust is lost |
| "I know everything about Linux."             | Nobody does, and it invites a hard test      |
| Listing 20 tools                             | No story, no depth                           |
| Saying "I'm a quick learner" with no example | Show it with a story                         |
| Criticising Windows or macOS                 | Keep it positive                             |

## If you blank out

> "I started using Linux because [reason], and since then I've mostly used Ubuntu for [what]. I'm still learning, and this role is a chance to go deeper."

## Practice routine

1. Write your answer from the template.
2. Say it aloud and time it. Aim for 60 to 90 seconds.
3. Record yourself. Listen for rushing, filler words and vagueness.
4. Prepare a one-minute reply for every item you mention.
5. Do a mock run (see `mock-interviews/`).
