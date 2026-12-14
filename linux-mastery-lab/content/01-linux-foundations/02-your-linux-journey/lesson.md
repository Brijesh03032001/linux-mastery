# Lesson 1.4: Your Linux Journey (Q1)

> **Interview question (Q1):** "Can you tell me how your journey with Linux started and what experience you have with Ubuntu itself?"
> **Priority:** High. It is the opening question, so it sets the tone for the whole interview. **Preparation time:** 30 to 45 minutes for the method (sections 1 to 9), plus about 90 minutes for the concepts in section 10, plus practice.
> **This lesson is different from the others.** Your answer is **your own true story**, and only you can supply the facts. Sections 1 to 9 give you the method. Section 10 then teaches the Linux ideas that a strong story rests on, so you can handle the follow-up questions with understanding. A finished personal answer is kept in a **private, local-only file** next to this lesson (`my-answer.private.md`), so personal details are never published.

## What you will be able to do after this lesson

- Understand what the interviewer is really asking.
- Build a clear 60 to 90 second answer from **your own** experience.
- Plan for the follow-up questions your answer invites.
- Handle honestly the case where your experience is limited.
- Explain the ideas behind a typical Linux story: failing services, exit codes, `epoll`, what "saved" means, snap confinement, signed repositories, and LTS testing (section 10).

---

## 1. What the interviewer is really asking

This is an opening question, so it is partly a warm-up and partly a test. They want to learn:

| They want to know                             | Which they find out from                              |
| --------------------------------------------- | ----------------------------------------------------- |
| **Genuine interest** in Linux and open source | Whether your story has curiosity and initiative in it |
| **Depth of real experience**                  | Specific things you did, not generic claims           |
| **How you learn**                             | How you went from beginner to where you are           |
| **Ubuntu familiarity**                        | Which versions, which tasks, which problems           |
| **Honesty and communication**                 | A clear, truthful, well-organised answer              |

They will also **choose follow-up questions from what you say**. Everything you mention is fair game.

> **Key idea** Every item you mention is a promise to answer a follow-up about it. Mention only what you can discuss.

---

## 2. The shape of a good answer

Use a short story with four beats:

![The shape of the answer](diagrams/answer-arc.png)

1. **The start**: when and why you first used Linux.
2. **The growth**: what you did next, with real specifics.
3. **Ubuntu now**: what you use it for and what you can do.
4. **Where you are heading**: why this role, and what you want to learn.

Keep it to **60 to 90 seconds**. A longer answer loses the listener. If they want more, they will ask.

---

## 3. Workshop: gather your raw material

Answer these questions in writing. Use real facts only. Short notes are enough.

### Part A: The start

1. When did you first use Linux? (Year or stage: school, university, first job.)
2. What made you try it? (Curiosity, a course, a project, a job need, an old laptop, a friend.)
3. What was the first thing you did with it? What was hard at the start?
4. Which distribution first? Ubuntu or something else?

### Part B: The growth

5. What have you done with Linux since? List concrete things. Examples of the _kind_ of thing (use only what is true for you):
   - installed and set up Ubuntu on a laptop, a VM, WSL, or a cloud instance
   - used the command line daily: files, permissions, [`grep`](/commands/grep), [`find`](/commands/find), [`ssh`](/commands/ssh)
   - installed software with [`apt`](/commands/apt), or snaps
   - written shell scripts to automate something
   - managed services with [`systemctl`](/commands/systemctl), or read logs with [`journalctl`](/commands/journalctl)
   - set up a web server, a database, a Docker container
   - used Git, built software from source, or contributed to an open-source project
   - worked on a university or work project that ran on Linux
   - troubleshot a problem (a failed boot, a full disk, a permission error)
6. What is one problem you solved, and how? (This is your best material.)
7. What did you learn from it?

### Part C: Ubuntu specifically

8. Which Ubuntu releases have you used (for example an LTS release)?
9. In what form: desktop, server, VM, WSL, cloud, container?
10. What do you like about Ubuntu? (Be specific: `apt`, release cycle, documentation, community, snaps, cloud images.)

### Part D: Where you are heading

11. Why does this role or Canonical interest you?
12. What are you currently learning?

---

## 4. Turn your notes into the answer

Fill in this skeleton using your notes. Use your own words, and keep every sentence true.

> "I first used Linux **[when]**, when **[why: for example, my course required it, or I was curious about how servers work]**. **[One sentence on the beginning: what you did and what you found hard or interesting.]**
>
> Since then I've **[two or three specific things you actually did]**. For example, **[one concrete story: a problem you solved or something you built, and what you learned]**.
>
> With Ubuntu specifically, I've used **[releases, and in what form: desktop, server, VM, WSL, cloud]**, mostly for **[what]**. I'm comfortable with **[two or three real skills: the command line, apt, systemd, SSH, shell scripting]**.
>
> I'm interested in this role because **[a true reason: open source, Ubuntu's role in cloud and server, wanting to go deeper into the system]**, and I'm currently **[what you are learning]**."

**Quality checks:**

- Is every claim something I could discuss for two minutes?
- Is there at least one **specific** example, not just a list of tools?
- Does it sound like me, not like a brochure?
- Is it under 90 seconds when said aloud?

---

## 5. If your experience is limited

That is fine, and common. Honesty with enthusiasm and a clear learning path is a strong answer.

**Principles:**

- **Do not inflate.** One claimed skill you cannot defend costs more than ten honest gaps.
- **Show momentum.** Interviewers value fast learners who take initiative.
- **Use what you have.** A university course, a home lab, a VM, WSL, a cloud free tier, a personal project, preparing seriously for this interview: all count if true.
- **Be specific about what you do know.** Concepts you have studied carefully are real knowledge.

**Example structure for a learner (adapt with your own facts):**

> "My experience with Linux is [at an early stage / mostly academic / mostly on virtual machines], but it's something I've been working on deliberately. I started [how], and so far I've [specific things]. I've been using Ubuntu on [form] and practising [skills]. I'm preparing seriously: for example, I've been studying how the kernel manages memory, how systemd works and how SSH and containers work, so I'm comfortable explaining the concepts and I learn quickly by doing. This role interests me because [true reason]."

---

## 6. Plan for the follow-ups

Every item you mention can become a question. Prepare a one-minute answer for each.

| If you mention...                  | They may ask...                                                | Lesson to review |
| ---------------------------------- | -------------------------------------------------------------- | ---------------- |
| The command line                   | "Which commands do you use most? What does `ls -l` show?"      | 1.1, 4.1, 4.3    |
| `apt`                              | "`apt update` vs `upgrade`? What is dpkg?"                     | 5.2              |
| Shell scripts                      | "How do you run one? What about permissions?"                  | 3.4, 3.5         |
| systemd or services                | "Walk me through restarting a service"                         | 6.1, 6.2         |
| SSH                                | "How does SSH work?"                                           | 7.2              |
| Docker or containers               | "Container vs VM?"                                             | 8.1              |
| WSL                                | "WSL 1 vs WSL 2?"                                              | 8.5              |
| A cloud instance                   | "VM or container?"                                             | 8.2              |
| A problem you solved               | "What was the root cause? How did you find it?"                | case studies     |
| Open source                        | "Have you contributed? Licences?"                              | 9.1, 9.2         |
| A service that kept failing        | "Walk me through diagnosing it."                               | 10.1, 6.1        |
| Exit codes, Bash or Terraform      | "Why does the exit code matter?"                               | 10.2, 3.5        |
| A network server or `epoll`        | "What is epoll? Level or edge triggered?"                      | 10.3             |
| Recovery or durability             | "Does a successful restart prove it is durable?"               | 10.4             |
| Snaps, signed sources, permissions | "What does strict confinement mean? What does `signed-by` do?" | 10.5, 4.3        |
| LTS releases or package testing    | "Which releases? `remove` versus `purge`?"                     | 10.6, 5.2        |
| QEMU or cross-compiling            | "QEMU versus KVM?"                                             | 10.7, 8.1        |

**Rule:** only mention what you are ready to be asked about.

---

## 7. Common mistakes

| Mistake                              | Better                                      |
| ------------------------------------ | ------------------------------------------- |
| A list of tools with no story        | One specific example, with what you learned |
| Claiming expert-level experience     | Honest level, with evidence                 |
| Reciting a CV                        | A short story with a reason                 |
| Too long (3 minutes)                 | 60 to 90 seconds, then stop                 |
| Mentioning topics you cannot discuss | Mention only what you can defend            |
| Negativity about other systems       | Neutral, positive about Linux               |
| No link to the role                  | End with why you are interested             |

> **Common mistake** Memorising a script word for word. It sounds recited, and one interruption derails it. Memorise the four beats and your one story; let the sentences come fresh each time.

---

## 8. Self-test

<details>
<summary>1. Why do interviewers ask this first?</summary>

To gauge genuine interest, real experience, how you learn and how you communicate, and to choose follow-up topics from your answer.
</details>

<details>
<summary>2. How long should the answer be?</summary>

60 to 90 seconds. If they want more, they will ask.
</details>

<details>
<summary>3. What are the four beats?</summary>

The start, the growth with specifics, Ubuntu now, and where you are heading.
</details>

<details>
<summary>4. What should you do if your experience is limited?</summary>

Be honest, show momentum and the specifics of what you do know, and describe how you are learning.
</details>

<details>
<summary>5. Why mention only what you can discuss?</summary>

The interviewer will pick follow-up questions from your answer. Anything you cannot defend becomes a weak point.
</details>

<details>
<summary>6. Which is stronger, and why: naming ten tools you have used, or a 20-second story about one problem you solved?</summary>

The story. It shows how you think (what you looked at, what the cause was, what you learned), and it gives the interviewer a follow-up you are ready for. A list proves only that you have heard of the tools.
</details>

---

## 9. Your finished answer

Your finished answer is a personal document, so it is kept in a **private file** that is never published. Next to this lesson, it is called `my-answer.private.md`. The repository's `.gitignore` rule `*.private.md` keeps it out of Git, and the website build skips it.

If you are following this course yourself, create that file and put these parts in it:

1. a **claims table**: each thing you plan to say, where the evidence is, and whether you can defend it,
2. your **30, 60 and 90 second** answers, written for the ear,
3. a sentence for **each number** you quote (how did you measure it?),
4. **fallback wording** for every detail you are not sure of, and
5. the **readiness check**: tick a box only if you could explain it aloud for a minute with no notes.

The rule never changes: **every sentence must be true, and every mention is a promise to answer a follow-up.**

---

## 10. The concepts behind a strong answer

A good Linux-journey answer mentions real work. Real work invites follow-up questions, and the follow-ups ask about the **ideas** under the work. This section teaches those ideas one at a time, so you can explain each from understanding. Each part ends with a short way to say it.

| Part | Idea                                                             | Typical line in an answer that invites it                                  |
| ---- | ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 10.1 | A service that keeps failing: systemd, `systemctl`, `journalctl` | "I used systemctl and journalctl to find the cause of recurring failures." |
| 10.2 | Scripts that fail safely: exit codes, Bash, Terraform            | "My scripts stop with a non-zero exit code."                               |
| 10.3 | A network server: sockets, non-blocking I/O, `epoll`             | "I wrote a server with non-blocking sockets and epoll."                    |
| 10.4 | Storage: what "saved" really means                               | "I tested recovery after killing the process."                             |
| 10.5 | Security: permissions, IAM, snap confinement, `signed-by`        | "I work with permissions, strict snap confinement and signed sources."     |
| 10.6 | Packages and LTS: testing install, upgrade, removal              | "I tested install, upgrade and removal on two LTS releases."               |
| 10.7 | QEMU and cross-architecture builds                               | "I cross-compiled for ARM64 and tested under QEMU."                        |
| 10.8 | What "under load" means                                          | "I want to understand how the kernel behaves under load."                  |

---

### 10.1 When a service keeps failing: systemd, systemctl and journalctl

First, three terms. A **service** is a program that runs in the background without a terminal, such as a web server. **systemd** is the program that starts and watches services on Ubuntu; each service is described by a small text file called a **unit file**. systemd also collects everything services print into a log called the **journal**.

Picture systemd as a building manager. Each morning it opens the shops (the services) in the right order, and it keeps a log book of everything that happens. A service that "keeps failing" is a shop that opens, closes a few seconds later, and opens again.

Your job is to **read the log book**. Restarting the shop and hoping is not a diagnosis.

| Step | Command                                           | What you learn                                                                                             |
| ---- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1    | `systemctl status myapp`                          | The state (active or failed), how the last run ended, and the last log lines                               |
| 2    | `journalctl -u myapp -b`                          | Everything the service logged since this boot                                                              |
| 3    | `journalctl -u myapp -p err --since "7 days ago"` | Only the errors this week. Count the repeated messages: that is how you see the pattern behind "recurring" |
| 4    | `systemctl cat myapp`                             | The unit file systemd is really using                                                                      |
| 5    | `namei -l /path/to/file`                          | The permissions on **every folder along a path**, which is where the hidden problem often is               |

**Reading the exit line in `systemctl status`.** When a program ends, it hands back a small number, its _exit status_ (section 10.2). systemd shows it, and the number tells you who failed:

| You see                                      | It usually means                                                                                                             |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `status=1/FAILURE` (or another small number) | systemd started the program, and the program chose to exit with an error. Read the program's own message in the journal      |
| `status=203/EXEC`                            | systemd could not even run the program: a wrong path in `ExecStart=`, a missing execute bit, or a bad first line in a script |
| `status=200/CHDIR`                           | systemd could not enter the `WorkingDirectory=`                                                                              |
| `status=217/USER`                            | The user named in `User=` does not exist                                                                                     |
| `signal=KILL`, or `Result: oom-kill`         | Something killed the process, often the out-of-memory killer (Lesson 2.1)                                                    |

A rule of thumb: a status in the **200s** means systemd failed while _preparing_ to run the program, so your code never started. The full list is in `man systemd.exec`, in the section on process exit codes.

```mermaid title="Reading a failing service"
flowchart TD
  A["systemctl status myapp"] --> B{How did it end?}
  B -->|"small status, like 1"| C[The program failed]
  B -->|"status in the 200s"| D[systemd could not start it]
  B -->|"signal=KILL or oom-kill"| E[Something killed it]
  C --> F["journalctl -u: read its error"]
  D --> G["Check ExecStart, User, WorkingDirectory"]
  E --> H["journalctl -k: look for the OOM killer"]
```

**The usual root causes of a bad startup or bad permissions:**

1. The service runs as a limited user (`User=appuser`) and cannot read its config file or write to its log or data folder.
2. The program file has no execute bit (see Lesson 3.4).
3. A wrong path or working directory.
4. A missing environment variable, because the file that sets it was never loaded (`EnvironmentFile=`, Lesson 3.2).
5. Starting too early, before the network or the database is ready (`After=`, `Wants=network-online.target`).
6. A **crash loop** hidden by `Restart=always`. The first error scrolls away, so look for the _earliest_ failure.

A small unit file shows where those settings live:

```ini
[Service]
User=appuser
WorkingDirectory=/opt/app
EnvironmentFile=/etc/app/app.env
ExecStart=/opt/app/bin/server
Restart=on-failure
RestartSec=5
```

**The fix cycle:**

1. `sudo systemctl edit myapp` creates a small override file and reloads systemd for you. (If you edit a unit file by hand instead, run `sudo systemctl daemon-reload` afterwards.)
2. `sudo systemctl restart myapp`.
3. `systemctl status myapp` to check.

> **Common mistake** Treating `Restart=on-failure` as the fix. It is a safety net that hides the symptom. The fix is the root cause, and the proof is that the failures stop coming back.

> **Try it** In the [playground](/playground), run `systemctl status cron`, then `journalctl -u cron`. Find the state line (`Active:`) and the log lines for that one service.

> **Say it like this:** "When a service kept failing, I started with `systemctl status` to see how it ended, then `journalctl -u` to read the history and count which error repeated. The cause turned out to be permissions and startup settings, such as the service user not being able to read a path, so I corrected those and checked that the failures stopped recurring."

---

### 10.2 Scripts that fail safely: exit codes, Bash and Terraform

Every command, when it ends, hands back a small number called its **exit status** (or exit code). `0` means success. Any other number (1 to 255) means some kind of failure. You can see it with [`echo`](/commands/echo) `$?` right after a command.

```bash
$ ls /nope
ls: cannot access '/nope': No such file or directory
$ echo $?
2
```

`ls` failed, so its exit status is not 0 (`ls` uses 2 for "could not access a name you gave me").

Why a script should care: **other tools read that number.**

- `&&` runs the right-hand command only if the left side returned 0.
- A CI pipeline (the automated build-and-test system) marks a job red when a script exits non-zero.
- systemd decides a service failed from it.

A script that prints "error" but exits 0 looks like a success to all of them. That is a _silent failure_, the worst kind.

```bash
#!/usr/bin/env bash
set -euo pipefail                 # stop on errors, unset variables, failed pipes

for tool in terraform jq; do      # check prerequisites first
  command -v "$tool" >/dev/null 2>&1 || { echo "missing: $tool" >&2; exit 1; }
done

terraform init
terraform apply
```

- `command -v tool` asks whether the tool exists. It returns non-zero if not.
- `>&2` sends the message to the **error** stream (Part C of the commands cheat sheet).
- `exit 1` ends the script with a failure code, so whoever called it knows.
- `set -euo pipefail` is a safety net with known limits (Lesson 3.5).

**Terraform in four lines.** It is not a Linux tool, but it often sits behind a "one-command setup". You write the infrastructure you _want_ in files (this is called _declarative_). `terraform init` downloads what is needed. `terraform plan` shows what would change. `terraform apply` makes it so. A **module** is a reusable package of that configuration.

A "one-command setup" is therefore a small wrapper script: **check, then run**, stopping loudly at the first problem.

> **Try it** In the [playground](/playground), run `ls /nope; echo $?`, then `ls /; echo $?`. Then try `test -d /etc && echo found` and `test -d /nope && echo found`: the second prints nothing, because `&&` saw a non-zero status.

> **Say it like this:** "I wrapped Terraform in a Bash script that checks the prerequisites first and exits with a non-zero code if anything is missing. That matters because CI and other tools decide success or failure from the exit code, so a failure can't pass silently."

---

### 10.3 A network server: sockets, non-blocking I/O and epoll

The problem: a server must talk to many clients at once, but most of the time each client is silent. How do you avoid wasting effort on the silent ones?

Imagine a restaurant with 1,000 tables.

- **One waiter stuck at one table** (_blocking_ I/O, where a read waits until data arrives). He stands there until that table orders. The other 999 wait.
- **One waiter per table** (a _thread_, an independent line of execution, per client). It works for a few dozen tables. For thousands, you pay a lot for all those waiters: memory, and time lost switching between them.
- **One waiter with a panel of lights** (`epoll`). The kernel lights up exactly the tables that need attention. The waiter serves only those, then looks at the panel again.

![How epoll works](diagrams/epoll-event-loop.png)

**The ideas, in order:**

1. **Socket and file descriptor.** A socket is an endpoint for network traffic. Like a file, you read from it and write to it through a number called a file descriptor.
2. **Non-blocking.** A normal `read` on an empty socket _sleeps_. A non-blocking `read` returns immediately with the error `EAGAIN`, which means "nothing yet, try later". That is how one thread avoids getting stuck.
3. **epoll.** You register each socket **once** (`epoll_ctl`). The kernel keeps an **interest list** (what you registered) and a **ready list** (what has data). `epoll_wait` hands you only the ready ones. The older `select` and `poll` make you pass the whole list every time, so their cost grows with the number of sockets. epoll scales well to a large number of them.
4. **Level-triggered or edge-triggered.**
   - _Level-triggered_ (the default): "this socket still has data" is reported every time you ask, until you read it all.
   - _Edge-triggered_: you are told **only when something new arrives**. If you read only part of the data and then wait, you may **hang** with data sitting unread. The rule is to read until you get `EAGAIN`, and to use non-blocking sockets.
5. **TCP is a stream, not a set of messages.** One `read` can return half a message, or a message and a half. The network does not keep your message boundaries. So the server keeps a **buffer per client**, appends the new bytes, then parses out **only complete messages** and leaves the rest for next time. Messages need a way to show where they end: a newline, or a length at the start.
6. **epoll is Linux-specific.** macOS and BSD use `kqueue`, and Windows uses IOCP. Libraries hide the difference.

**Trade-offs worth knowing:** a single-threaded event loop needs few locks, but one slow handler delays every client, and one thread uses only one CPU core. Real servers often run one loop per core.

**Tools to look at a server (on a real Linux machine):** [`ss`](/commands/ss) `-tlnp` (listening ports and the process), `ls /proc/PID/fd` (its open descriptors), `ulimit -n` (the open-file limit per process), `strace -e trace=epoll_wait,epoll_ctl -p PID` (watch the calls).

> **Key idea** epoll turns "check every client" into "the kernel tells me which clients are ready", so one thread can serve thousands of mostly idle connections.

> **Say it like this:** "With epoll I register each socket once and the kernel tells me only the ones that are ready, so one thread can serve many clients without sitting on a blocking read. Because TCP is a byte stream, I keep a buffer per client and only parse complete messages, since a read can return half a message or several at once."

---

### 10.4 Storage: what does "saved" really mean?

A word like "saved" hides three different places. Think of writing a letter: the draft on your desk, the letter in the outgoing tray, and the letter delivered.

![What saved means](diagrams/what-saved-means.png)

| Level | Where the data is                                     | Survives `kill -9`? | Survives power loss?          |
| ----- | ----------------------------------------------------- | ------------------- | ----------------------------- |
| 1     | Your program's own memory (variables, your buffers)   | **No**              | No                            |
| 2     | The kernel's **page cache** (after `write()` returns) | **Yes**             | **No**, unless it was flushed |
| 3     | The disk (after `fsync()` returns)                    | Yes                 | **Yes**                       |

- The **page cache** is the part of RAM where the kernel keeps file data. `write()` hands data to the kernel, which usually holds it there and writes it to disk a little later. So "the write call worked" does **not** mean "it is on the disk".
- `fsync()` forces a file's data and its details (size, times) out to the storage device, and the call returns only when the device says it is done. A **new file** also needs its **folder** flushed, because the folder entry is separate data (the `fsync` man page says so).
- A _signal_ is a short notice the kernel delivers to a process. **`SIGKILL` (sent by `kill -9`) cannot be caught, blocked or ignored.** The program gets no chance to clean up or flush its own buffers. That makes it an honest way to test a crash: anything still sitting in the program's memory is gone.

**What a SIGKILL test proves, and what it does not.** Suppose a test saves known values, kills the process with `SIGKILL`, starts a fresh process on the same files, and finds the values. That proves **recovery of saved state after an abrupt process death**. It does **not** prove:

- that writes made _after_ the last save survive,
- that a save interrupted halfway is safe,
- that data survives a **power loss** or kernel crash (that needs `fsync`).

> **Common mistake** Saying "it is durable" when you mean "it survived a process kill". After `kill -9` the kernel is still running and still holds the page cache. Power loss takes the page cache with it.

**Two patterns to know:**

- **Atomic replace.** Write a new file next to the old one, `fsync` it, then `rename` it over the old name. A `rename` that replaces a file is atomic: another process never sees the name missing. Then flush the folder.
- **Log and replay.** Append every change to a log, and rebuild the state from the log on start-up. Add checksums so a half-written last entry can be spotted and ignored.

A journaling filesystem such as ext4 protects the filesystem's own structure after a crash. It does not, by itself, make _your application's_ data consistent.

> **Try it** In the [playground](/playground), run `free -h`. The `buff/cache` column is mostly the page cache: file data the kernel is holding in RAM. Lesson 2.1 explains why that memory still counts as "available".

> **Say it like this:** "I tested recovery by saving known values, killing the process with SIGKILL, restarting on the same data and checking the values and new writes. That shows recovery of saved state after an abrupt process death. It doesn't show that unsaved writes survive, that an interrupted save is safe, or that data survives power loss. That would need fsync and a different test."

---

### 10.5 Security: four everyday ideas

**1. Permissions and least privilege.** Every file has an owner, a group, and read, write and execute bits for the owner, the group and everyone else (Lesson 4.3). **Least privilege** means giving each user or service only what it needs: a service gets its own limited user, and `chmod 777` is never the answer. [`ls`](/commands/ls) `-l` shows the bits, and [`namei`](/commands/namei) `-l` shows them along a whole path.

> **Try it** In the [playground](/playground), run `namei -l /etc/passwd`. Each line is one step of the path (`/`, `etc`, `passwd`) with its permissions and owner. A service needs the right to pass through every folder, not only to read the last file.

**2. Scoped cloud IAM.** IAM means _identity and access management_. A **policy** says which identity may do which actions on which resources. _Scoped_ means narrow: allow only the actions and resources the job needs, and prefer a **role** with short-lived credentials over a shared long-term key.

**3. Strict snap confinement.** A _snap_ is a self-contained application package, and it runs in a sandbox. Under **strict confinement**, three kernel security features stop the app from touching the rest of the system:

- **AppArmor** decides which files and resources the app may use.
- **seccomp** decides which system calls it may make.
- **Namespaces** decide what it can see.

The app asks for access through **interfaces**: it declares a _plug_ (for example, network access), and the system connects it to a _slot_. Some connect automatically, and others need `snap connect`. Look with [`snap`](/commands/snap) `connections NAME`.

There are two other modes. **Classic** confinement gives a snap the full access of a traditional app; it is a special case for snaps that cannot work under strict. **Devmode** keeps the rules but only _logs_ violations, which helps developers find the interfaces they need; a devmode snap cannot go to the stable channel. A `.deb` package has no such sandbox by default.

Denials show in the kernel log, for example: `sudo journalctl -k | grep -i 'apparmor="DENIED"'`.

**4. `signed-by` for package sources.** A _repository_ is a server that publishes packages for `apt`. `apt` checks that a repository's package lists are **signed** with a cryptographic key (GPG), so nobody can slip in a fake list. The question is _which keys to trust for which repository_.

- The old way, `apt-key add`, put the key in one **global** keyring. That key could then vouch for **any** repository on the machine.
- The newer way stores the key in a **file** and ties it to **one repository** with `signed-by`:

```text
deb [signed-by=/etc/apt/keyrings/example.gpg] https://repo.example.com/ubuntu noble main
```

or, in the newer `.sources` file format, `Signed-By: /etc/apt/keyrings/example.gpg`. Debian's guidance is to keep such keys out of `/etc/apt/trusted.gpg.d` and to point `signed-by` at a **file**. Keyring files that a package installs live in `/usr/share/keyrings`, and ones you manage yourself live in `/etc/apt/keyrings`.

One honest limit: `signed-by` limits _who can vouch for the repository_. It does not make the packages safe. A package can run scripts as root when it installs, so only add repositories you trust.

> **Say it like this:** "For snaps I use strict confinement, where AppArmor, seccomp and namespaces sandbox the app and I grant only the interfaces it needs. For apt sources, I use signed-by so a key is trusted for one repository only, rather than adding it to the global keyring."

---

### 10.6 Packages and LTS: testing install, upgrade and removal

**LTS** means Long-Term Support. A new LTS comes out every two years, in April. For Ubuntu 24.04 LTS, standard security maintenance runs to May 2029, extends to May 2034 with Ubuntu Pro, and can reach May 2039 with the Legacy add-on (Canonical's release-cycle page). People choose LTS for servers because it is stable and supported for years.

**Why test on more than one release?** Different releases ship different versions of the C library (glibc), OpenSSL, Python and systemd. A program built on a _newer_ release may refuse to run on an _older_ one, with an error saying that a required `GLIBC_2.xx` version was not found (Lesson 5.1). So you test on the **oldest and newest** releases you support.

**The life of a `.deb`.** A `.deb` is Ubuntu's package file format. Each package can carry scripts (`preinst`, `postinst`, `prerm`, `postrm`) that run before and after each step. They are where services get started, stopped and set up.

```mermaid title="Testing a package's whole life"
flowchart LR
  A[Clean VM or container] --> B["Install: files and service OK?"]
  B --> C["Upgrade: new code, data and config kept?"]
  C --> D["Remove: program gone, config kept?"]
  D --> E["Purge: config gone too?"]
```

| Step    | Command                               | What to check                                                                                                  |
| ------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Install | `sudo apt install ./pkg.deb`          | Files are in place (`dpkg -L pkg`), the service is enabled and running (`systemctl status`)                    |
| Upgrade | install the newer `.deb` the same way | The service runs the **new** code, **data is kept**, and your changed config files are kept (or you are asked) |
| Remove  | `sudo apt remove pkg`                 | The program and its service are gone. **Config is kept**                                                       |
| Purge   | `sudo apt purge pkg`                  | Config is gone as well. User data is not deleted by surprise                                                   |

Broken half-installs are repaired with `sudo dpkg --configure -a` and `sudo apt -f install` (Lesson 5.2).

**The life of a snap.** `snap install` (for a local file, `--dangerous`), `snap refresh`, `snap revert`, `snap remove`. A snap's data lives in `/var/snap/NAME/` and each user's data in `~/snap/NAME/`.

**Good practice:** run each test on a **clean machine**, such as a fresh container or VM, so leftovers from the last run cannot hide a bug.

> **Try it** In the [playground](/playground), run `dpkg -L coreutils | head` to list the first files one installed package put on the system.

> **Say it like this:** "For each release I tested the whole lifecycle: install, upgrade and removal. I checked the files, the service state, that data and config survived the upgrade, and that remove and purge behaved differently. I used two LTS releases because library and tool versions differ between them."

---

### 10.7 QEMU and cross-architecture builds

A program compiled for one CPU family (for example **AMD64**, the usual PC and server chip) cannot run on another (for example **ARM64**). Building on one to produce the other is **cross-compiling**.

- **QEMU** is an emulator: software that imitates a machine. In _user mode_ it can run a single ARM64 program on an AMD64 machine, which is handy for **functional tests** of a cross-compiled binary. It is slower than native. In _system mode_ it emulates a whole machine.
- **KVM** is the Linux kernel's built-in virtualisation. QEMU uses it to run guests at near-native speed, but only when the guest has the **same CPU architecture** as the host.
- **LXD**, developed by Canonical and built on the LXC container technology, manages **system containers** and virtual machines (Lesson 8.1).

If you have used QEMU for emulated testing but not KVM or LXD in production, say exactly that. It is a respected answer.

---

### 10.8 What "under load" means: your next learning step

A system "under load" is short of some resource. Check four of them, and for each ask three questions: how **busy** is it, is work **queuing** behind it, and are there **errors**?

| Resource | Quick look                                                                                              | Lessons  |
| -------- | ------------------------------------------------------------------------------------------------------- | -------- |
| CPU      | [`uptime`](/commands/uptime), [`top`](/commands/top), [`vmstat`](/commands/vmstat) `1` (the `r` column) | 2.3, 3.1 |
| Memory   | [`free`](/commands/free) `-h`, `vmstat 1` (`si` and `so`)                                               | 2.1, 2.2 |
| Disk     | `iostat -x 1`                                                                                           | 4.4      |
| Network  | `ss -s`, `ss -ti`                                                                                       | 7.1      |

It is fine, and impressive, to say these are the areas you are deepening, as long as you show a plan.

---

### 10.9 One-line revision table

| Idea            | One sentence                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Failing service | Read `systemctl status` and `journalctl -u`, find the repeating error, fix the root cause, then check it stops recurring |
| Exit code       | 0 is success and anything else is failure. Other tools read it, so a script must set it honestly                         |
| epoll           | The kernel keeps a ready list, and you wait on it, so one thread serves many sockets                                     |
| Edge-triggered  | You are told only about new data, so you must read until `EAGAIN`                                                        |
| TCP             | A byte stream, so keep a buffer per client and parse complete messages only                                              |
| "Saved"         | Program memory, then page cache after `write`, then disk after `fsync`. `kill -9` loses only the first                   |
| SIGKILL         | Cannot be caught, so no cleanup runs                                                                                     |
| Strict snap     | Sandboxed by AppArmor, seccomp and namespaces, with access granted through interfaces                                    |
| `signed-by`     | Ties a signing key to one repository, instead of trusting it everywhere                                                  |
| LTS             | Two-year cadence, five years standard support, more with Ubuntu Pro                                                      |
| remove vs purge | Remove keeps config. Purge deletes it                                                                                    |

### Self-test for this section

<details>
<summary>1. A status line shows 203/EXEC. What does it suggest?</summary>

systemd could not run the program at all: a wrong `ExecStart=` path, a missing execute bit, or a bad shebang. Your code never started.
</details>

<details>
<summary>2. Why should a script exit with a non-zero code on failure?</summary>

CI, `&&`, systemd and other tools decide success from the exit code. An error message with exit 0 looks like success.
</details>

<details>
<summary>3. What does epoll give you that one thread per client does not?</summary>

One thread can serve many sockets, because the kernel reports only the ready ones. It avoids the memory and switching cost of thousands of threads.
</details>

<details>
<summary>4. What goes wrong with edge-triggered epoll if you read only part of the data?</summary>

You are not told again until new data arrives, so you may wait forever with data unread. Read until `EAGAIN`.
</details>

<details>
<summary>5. Why can one TCP read return half a message?</summary>

TCP is a byte stream and does not keep message boundaries. You must buffer per client and parse complete messages.
</details>

<details>
<summary>6. Does surviving kill -9 prove data is durable?</summary>

No. It shows saved state is recovered after a process death. Surviving power loss needs `fsync`, and unsaved writes or an interrupted save are not covered.
</details>

<details>
<summary>7. What does signed-by improve over apt-key add?</summary>

It ties a key to one repository instead of adding it to a global keyring that can vouch for any repository.
</details>

<details>
<summary>8. Why test an install, upgrade and removal on two LTS releases?</summary>

Library and tool versions differ between releases, so something that works on one may fail on the other.
</details>

<details>
<summary>9. What is the difference between apt remove and apt purge?</summary>

Remove deletes the program and keeps its config files. Purge deletes the config too.
</details>

<details>
<summary>10. A program's <code>write()</code> returned success, and a second later the machine lost power. Is the data on disk?</summary>

Not necessarily. A successful `write()` means the kernel has the data in its page cache, in RAM. It reaches the disk later, or when the program calls `fsync()`. Without `fsync`, a power loss can lose it.
</details>

<details>
<summary>11. A service shows <code>status=1/FAILURE</code>. Why is checking the <code>ExecStart=</code> path probably the wrong first move?</summary>

A small status like 1 means systemd did start the program, and the program itself chose to exit with an error. The path worked. Read the program's own error message with `journalctl -u NAME` instead. A wrong path would show as `203/EXEC`.
</details>

---

## 11. Summary

This opening question asks for a short, true story in four beats: how you started, how you grew (with one specific example), what you do with Ubuntu now, and where you are heading. Keep it to 60 to 90 seconds and mention only what you can defend, because every item becomes a follow-up. Section 10 gives you the understanding behind common story items: diagnosing a failing service from its exit status and journal, honest exit codes in scripts, epoll and TCP streams, the three meanings of "saved", snap confinement and `signed-by`, package lifecycle testing on LTS releases, and QEMU versus KVM.

**Next:** `interview-prep.md` (templates and likely follow-ups) and `cheatsheet.md`.
