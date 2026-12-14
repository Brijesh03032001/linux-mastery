# Mock Interview 3: The Follow-Up Drill

**What this is:** in a real interview, a good first answer only earns the next, deeper question. This drill chains follow-ups the way an interviewer would, so you can practise going from the headline to the mechanism.

**How to use it:** read the opening question and answer. Then read the first follow-up and answer. Keep going down the chain. Each level should be answerable in 20 to 40 seconds. If you stall, that is the exact place to revise.

Hint of the answer is in brackets, and the lesson to review is at the end of each chain.

---

## Chain 1: Memory (Q3, Q4)

1. A program needs 300 GB and the machine has 256 GB. What helps? _(virtual memory, swap)_
2. How does it use more memory than RAM? _(pages, page table, demand paging)_
3. What happens when it touches a page that is on disk? _(page fault, kernel reads it back)_
4. How does the kernel pick what to move out? _(approximate LRU)_
5. Why not exact LRU? _(would need the kernel on every access)_
6. What does the hardware provide instead? _(accessed bit)_
7. What are the active and inactive lists? _(promote on reference, scan the cold tail)_
8. What exactly is written to swap? _(only anonymous pages)_
9. What if swap is also full? _(OOM killer)_
10. Would a single 300 GB `malloc` succeed with no swap? _(refused: larger than RAM plus swap in default mode)_
11. What if the working set is bigger than RAM? _(thrashing)_

Lessons: 2.1, 2.2, 2.3.

## Chain 2: Services (Q8, Q9)

1. What is systemd? _(PID 1, service manager)_
2. What is a unit, and what is a target?
3. A service is enabled but not running. Why might that be? _(failed, stopped, condition)_
4. What is the difference between active and enabled?
5. What do stop, disable and mask do?
6. If I disable a service, how can it still start? _(manual, dependency, socket, timer)_
7. What does `mask` physically do? _(symlink to /dev/null)_
8. I edited the unit file. Now what? _(daemon-reload, then restart)_
9. How do I read the service's logs? _(journalctl -u)_
10. A service works by hand but fails under systemd. Why? _(user, environment, directory, PATH)_

Lessons: 6.1, 6.2, 6.3.

## Chain 3: Permissions (Q7)

1. `./fo.sh` gives "Permission denied". What is wrong? _(no x bit)_
2. Why does a new file not have it? _(666 minus umask)_
3. How do you fix it? _(chmod +x)_
4. Why `./` rather than just `fo.sh`? _(not in PATH)_
5. It still fails with x set. What next? _(r, directories, noexec, AppArmor)_
6. How would you find which directory blocks you? _(namei -l)_
7. What is a `noexec` mount, and why is it used? _(hardening)_
8. What does x mean on a directory? _(traverse)_
9. What do you need to delete a file? _(w and x on the parent)_
10. Explain the sticky bit. _(only owners can delete in a shared dir)_

Lessons: 3.4, 4.3.

## Chain 4: Libraries and packaging (Q6, Q16)

1. What is a shared library? _(loaded at run time)_
2. How does a program find its libraries? _(RPATH, LD_LIBRARY_PATH, ld.so.cache, defaults)_
3. What does `ldconfig` do? _(rebuilds the cache)_
4. What is a soname? _(compatibility name)_
5. Why would you prefer static? _(portable, self-contained)_
6. What is the cost? _(patching needs rebuilds)_
7. How do containers and Snap relate to this? _(bundle libraries)_
8. What is a snap, technically? _(SquashFS image, snapd, AppArmor confinement)_
9. Who patches a vulnerable library in a snap? _(the publisher)_
10. Why does the base system remain deb? _(integration, central patching)_

Lessons: 5.1, 5.3.

## Chain 5: Virtualization (Q14, Q15, Q17)

1. Container vs VM? _(shared vs own kernel)_
2. What makes a container? _(namespaces, cgroups, security layers)_
3. Does an Ubuntu container have its own kernel? _(no)_
4. What does `uname -r` show inside? _(the host kernel)_
5. So how does Docker work on a Mac? _(hidden Linux VM)_
6. Is a cloud instance a VM or a container? _(VM)_
7. Why? _(tenant isolation)_
8. What about Fargate and Lambda? _(Firecracker microVMs)_
9. Is WSL 2 a VM? _(lightweight VM, real Linux kernel)_
10. WSL 1 vs WSL 2? _(translation layer vs real kernel)_

Lessons: 8.1, 8.2, 8.5.

## Chain 6: SSH (Q10)

1. What is SSH? _(encrypted remote login, port 22)_
2. How does it avoid sending the key? _(Diffie-Hellman)_
3. How does the client trust the server? _(host key, known_hosts)_
4. What is trust on first use?
5. How does public-key login work? _(challenge and signature)_
6. Does the private key leave your machine? _(no)_
7. Refused, timed out and publickey errors? _(three layers)_
8. How would you harden a server? _(no passwords, no root login)_

Lessons: 7.1, 7.2.

## Chain 7: Open source (Q12, Q13)

1. Apache vs GPL? _(permissive vs copyleft)_
2. What triggers the GPL's obligation? _(distribution)_
3. What does the AGPL change? _(network use)_
4. What is the LGPL for? _(libraries)_
5. Can I use GPL software inside my company without publishing? _(yes, if not distributed)_
6. Why have a code of conduct? _(expectations, inclusion, process, protection)_
7. What makes one effective? _(clear, enforced, confidential reporting)_
8. What are the criticisms? _(vague, selective, chilling) and responses_

Lessons: 9.1, 9.2.

## Chain 8: Real-time and compliance (Q18, Q20)

1. Why isn't real-time faster? _(predictable, not fast)_
2. What does PREEMPT_RT change? _(preemptible kernel, rt-mutex, threaded IRQs)_
3. What is priority inversion? _(and inheritance)_
4. What must the application do? _(RT priority, mlockall, isolated CPUs)_
5. How do you measure? _(cyclictest, maximum)_
6. What does "FIPS-compliant" mean? _(validated module, approved mode)_
7. What breaks in FIPS mode? _(MD5, old TLS, bundled crypto)_
8. Why is a statically linked binary a FIPS problem? _(own unvalidated crypto)_

Lessons: 2.4, 10.1.

---

## Debrief template

| Chain | Deepest level I answered well | The question where I stalled | Lesson to revisit |
| ----- | ----------------------------- | ---------------------------- | ----------------- |
| 1     |                               |                              |                   |
| 2     |                               |                              |                   |
| 3     |                               |                              |                   |
| 4     |                               |                              |                   |
| 5     |                               |                              |                   |
| 6     |                               |                              |                   |
| 7     |                               |                              |                   |
| 8     |                               |                              |                   |

**Rule of thumb:** if you can answer 7 levels deep in a chain, you can handle an interviewer's follow-ups on that topic.
