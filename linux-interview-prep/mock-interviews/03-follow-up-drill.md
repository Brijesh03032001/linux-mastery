# Mock Interview 3: The Follow-Up Drill

**What this is:** in a real interview, a good first answer only earns the next, deeper question. This drill chains follow-ups the way an interviewer would, so you can practise going from the headline to the mechanism.

**How to use it:** read the opening question and answer. Then read the first follow-up and answer. Keep going down the chain. Each level should be answerable in 20 to 40 seconds. If you stall, that is the exact place to revise.

Hint of the answer is in brackets, and the lesson to review is at the end of each chain.

---

## Chain 1: Memory (Q3, Q4)

1. A program needs 300 GB and the machine has 256 GB. What helps? *(virtual memory, swap)*
2. How does it use more memory than RAM? *(pages, page table, demand paging)*
3. What happens when it touches a page that is on disk? *(page fault, kernel reads it back)*
4. How does the kernel pick what to move out? *(approximate LRU)*
5. Why not exact LRU? *(would need the kernel on every access)*
6. What does the hardware provide instead? *(accessed bit)*
7. What are the active and inactive lists? *(promote on reference, scan the cold tail)*
8. What exactly is written to swap? *(only anonymous pages)*
9. What if swap is also full? *(OOM killer)*
10. Would a single 300 GB `malloc` succeed with no swap? *(refused: larger than RAM plus swap in default mode)*
11. What if the working set is bigger than RAM? *(thrashing)*

Lessons: 2.1, 2.2, 2.3.

## Chain 2: Services (Q8, Q9)

1. What is systemd? *(PID 1, service manager)*
2. What is a unit, and what is a target?
3. A service is enabled but not running. Why might that be? *(failed, stopped, condition)*
4. What is the difference between active and enabled?
5. What do stop, disable and mask do?
6. If I disable a service, how can it still start? *(manual, dependency, socket, timer)*
7. What does `mask` physically do? *(symlink to /dev/null)*
8. I edited the unit file. Now what? *(daemon-reload, then restart)*
9. How do I read the service's logs? *(journalctl -u)*
10. A service works by hand but fails under systemd. Why? *(user, environment, directory, PATH)*

Lessons: 6.1, 6.2, 6.3.

## Chain 3: Permissions (Q7)

1. `./fo.sh` gives "Permission denied". What is wrong? *(no x bit)*
2. Why does a new file not have it? *(666 minus umask)*
3. How do you fix it? *(chmod +x)*
4. Why `./` rather than just `fo.sh`? *(not in PATH)*
5. It still fails with x set. What next? *(r, directories, noexec, AppArmor)*
6. How would you find which directory blocks you? *(namei -l)*
7. What is a `noexec` mount, and why is it used? *(hardening)*
8. What does x mean on a directory? *(traverse)*
9. What do you need to delete a file? *(w and x on the parent)*
10. Explain the sticky bit. *(only owners can delete in a shared dir)*

Lessons: 3.4, 4.3.

## Chain 4: Libraries and packaging (Q6, Q16)

1. What is a shared library? *(loaded at run time)*
2. How does a program find its libraries? *(RPATH, LD_LIBRARY_PATH, ld.so.cache, defaults)*
3. What does `ldconfig` do? *(rebuilds the cache)*
4. What is a soname? *(compatibility name)*
5. Why would you prefer static? *(portable, self-contained)*
6. What is the cost? *(patching needs rebuilds)*
7. How do containers and Snap relate to this? *(bundle libraries)*
8. What is a snap, technically? *(SquashFS image, snapd, AppArmor confinement)*
9. Who patches a vulnerable library in a snap? *(the publisher)*
10. Why does the base system remain deb? *(integration, central patching)*

Lessons: 5.1, 5.3.

## Chain 5: Virtualization (Q14, Q15, Q17)

1. Container vs VM? *(shared vs own kernel)*
2. What makes a container? *(namespaces, cgroups, security layers)*
3. Does an Ubuntu container have its own kernel? *(no)*
4. What does `uname -r` show inside? *(the host kernel)*
5. So how does Docker work on a Mac? *(hidden Linux VM)*
6. Is a cloud instance a VM or a container? *(VM)*
7. Why? *(tenant isolation)*
8. What about Fargate and Lambda? *(Firecracker microVMs)*
9. Is WSL 2 a VM? *(lightweight VM, real Linux kernel)*
10. WSL 1 vs WSL 2? *(translation layer vs real kernel)*

Lessons: 8.1, 8.2, 8.5.

## Chain 6: SSH (Q10)

1. What is SSH? *(encrypted remote login, port 22)*
2. How does it avoid sending the key? *(Diffie-Hellman)*
3. How does the client trust the server? *(host key, known_hosts)*
4. What is trust on first use?
5. How does public-key login work? *(challenge and signature)*
6. Does the private key leave your machine? *(no)*
7. Refused, timed out and publickey errors? *(three layers)*
8. How would you harden a server? *(no passwords, no root login)*

Lessons: 7.1, 7.2.

## Chain 7: Open source (Q12, Q13)

1. Apache vs GPL? *(permissive vs copyleft)*
2. What triggers the GPL's obligation? *(distribution)*
3. What does the AGPL change? *(network use)*
4. What is the LGPL for? *(libraries)*
5. Can I use GPL software inside my company without publishing? *(yes, if not distributed)*
6. Why have a code of conduct? *(expectations, inclusion, process, protection)*
7. What makes one effective? *(clear, enforced, confidential reporting)*
8. What are the criticisms? *(vague, selective, chilling) and responses*

Lessons: 9.1, 9.2.

## Chain 8: Real-time and compliance (Q18, Q20)

1. Why isn't real-time faster? *(predictable, not fast)*
2. What does PREEMPT_RT change? *(preemptible kernel, rt-mutex, threaded IRQs)*
3. What is priority inversion? *(and inheritance)*
4. What must the application do? *(RT priority, mlockall, isolated CPUs)*
5. How do you measure? *(cyclictest, maximum)*
6. What does "FIPS-compliant" mean? *(validated module, approved mode)*
7. What breaks in FIPS mode? *(MD5, old TLS, bundled crypto)*
8. Why is a statically linked binary a FIPS problem? *(own unvalidated crypto)*

Lessons: 2.4, 10.1.

---

## Debrief template

| Chain | Deepest level I answered well | The question where I stalled | Lesson to revisit |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |

**Rule of thumb:** if you can answer 7 levels deep in a chain, you can handle an interviewer's follow-ups on that topic.
