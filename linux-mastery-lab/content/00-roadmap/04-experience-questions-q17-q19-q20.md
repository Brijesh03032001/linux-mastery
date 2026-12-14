# The "Have You Worked With...?" Questions: Best Sample Answers and a 2-Day Plan

**Covers:** Q17 (WSL), Q19 (OpenStack), Q20 (FIPS).
**Goal:** in two days you can answer all three confidently, truthfully, and in a way that holds up under follow-up questions.

---

## 1. The honest rule, and why it gives you the best answer

You asked for the best sample answer. The best answer to "have you worked with X?" is **not** "yes". It is the answer that stays true when the interviewer asks the next question. At Canonical, WSL, OpenStack and FIPS are all products or partnerships the interviewers know well. A claimed "yes" gets probed on the second question, and a bluff collapses there. A clear, specific "not hands-on, but I understand it, and here is how it works" is respected, and often scores better than a vague "yes".

So each answer below is built from sentences that are **true for anyone who has studied the topic**. Where a sentence is true **only if you did something yourself**, it is marked:

> **[ONLY IF TRUE]**

Delete those sentences unless you really did the thing. Use them only after you have done the optional exercise in section 6, and then say exactly what you did.

**The structure of every answer** (about 40 seconds):

1. **Honest status in one sentence.** No apology, no bluff.
2. **What it is, in one sentence.**
3. **How it works, in three or four sentences.** This is where you show real understanding.
4. **One practical point** that only someone who understood it would know.
5. **A bridge** to something you do have, or a concrete next step.

Stop there. Silence is fine. If they want more, they will ask.

---

## 2. Q17: WSL

### Best sample answer (about 40 seconds)

> "I haven't used WSL day to day, but I understand how it works. WSL lets you run a real Linux environment, typically Ubuntu, directly on Windows. WSL 1 translated Linux system calls into Windows ones. WSL 2, which is the default now, runs an actual Linux kernel inside a lightweight virtual machine that Windows manages, so compatibility is full: Docker works with it, and you can enable systemd with one setting in `/etc/wsl.conf`. A practical point I'd keep in mind is that projects should live inside the Linux filesystem, because accessing Windows files under `/mnt/c` crosses the VM boundary and is much slower. I'm comfortable with Ubuntu itself, so I'd be productive in WSL from day one."

_Why this works:_ it names the WSL 1 versus WSL 2 distinction (the one every interviewer expects), shows the real mechanism (a real kernel in a lightweight VM, which links to your container-vs-VM answer), includes one practical detail, and ends with a believable bridge.

**Only add this line if it is true for you** (you use Ubuntu in some form): "I use Ubuntu on **[a VM / Docker / a cloud instance / a dual-boot laptop]**." **[ONLY IF TRUE]**

### The 20-second version

> "Not hands-on. WSL 2 runs a real Linux kernel in a lightweight VM that Windows manages, which is why it's fully compatible, unlike WSL 1, which translated system calls. I'd keep project files inside the Linux filesystem for speed, and I know systemd can be enabled through `wsl.conf`."

### If you have genuinely used it

> "Yes. I used WSL 2 with Ubuntu on **[Windows 10 / 11]** for **[development / learning / Docker]**. I kept my projects in the Linux filesystem, because `/mnt/c` was noticeably slower. **[One real detail: for example enabling systemd, limiting memory in `.wslconfig`, or something that went wrong.]**" **[ONLY IF TRUE]**

### Follow-ups you should expect, with crisp answers

| Likely follow-up                      | Your answer                                                                                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| WSL 1 vs WSL 2?                       | WSL 1 translates syscalls, no Linux kernel. WSL 2 is a real Linux kernel in a lightweight VM, with full compatibility and fast Linux-filesystem I/O.                           |
| So is WSL 2 a VM?                     | Yes, a lightweight utility VM that Windows manages and starts in about a second. All installed distributions share that one kernel.                                            |
| How do you enable systemd?            | `[boot]` with `systemd=true` in `/etc/wsl.conf`, then `wsl --shutdown` and restart. (Per Microsoft's documentation.)                                                           |
| Where are the Linux files stored?     | In a virtual disk image (`ext4.vhdx`). Windows sees them at `\\wsl.localhost\<distro>`.                                                                                        |
| What are the limits?                  | Microsoft's kernel rather than the distro's, no normal boot process, slower `/mnt/c`, NAT networking by default, VM memory use. It is a developer tool, not a server platform. |
| How is it different from a normal VM? | Windows creates and manages it with almost no setup, it starts in about a second, and it is integrated with the Windows terminal and file system.                              |

**Connect it to your container answer:** "It's the same idea as Docker Desktop on a Mac: Linux needs a Linux kernel, so on Windows or macOS there is a lightweight Linux VM underneath."

---

## 3. Q19: OpenStack

### Best sample answer (about 45 seconds)

> "I haven't worked with OpenStack hands-on. I understand it as an open-source IaaS platform that you run on your own hardware, to give users self-service virtual machines, networking and storage, the same kind of service as EC2 but one you operate yourself. Nova handles compute, usually on KVM, Neutron the networking, Cinder block volumes, Glance the images, Keystone identity, and Horizon is the dashboard. When you launch an instance, Keystone authenticates you, Nova's scheduler picks a compute host, nova-compute fetches the image from Glance and a port from Neutron, libvirt starts the VM, and cloud-init configures it on first boot. I know Canonical supports it through Charmed OpenStack, with MAAS for bare-metal provisioning and Juju for deployment. I've used cloud instances **[on AWS / elsewhere]**, so the concepts map directly, and I'd expect the learning curve to be about operating it rather than the ideas."

**Only keep the cloud sentence if it is true.** If you have never used any cloud, replace it with: "I'd start by deploying a small test cloud to see the pieces working together." (That is a statement about the future, so it is always honest.)

_Why this works:_ it avoids the bluff, names the six services with their jobs, shows you know the launch sequence (which proves understanding, not memorisation), mentions Canonical's tooling accurately, and ends with an honest bridge.

### The 20-second version

> "Not hands-on, but I know it: an open-source IaaS platform for building your own cloud. Nova for VMs, Neutron networking, Cinder volumes, Glance images, Keystone identity. It's like running your own EC2, and Canonical supports it with Charmed OpenStack, Juju and MAAS."

### If you have genuinely used it

> "Yes. I **[launched instances through Horizon and the CLI / deployed a test cloud / used it at work]**. I worked with Nova, Neutron and Glance. **[One real detail: how security groups and floating IPs gave access to an instance, or a problem you solved.]**" **[ONLY IF TRUE]**

### Follow-ups you should expect, with crisp answers

| Likely follow-up                            | Your answer                                                                                                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is OpenStack, in a sentence?           | An open-source platform that turns your own servers, storage and network into a self-service cloud.                                                                                   |
| What happens when you launch an instance?   | Keystone token, Nova API, scheduler and Placement choose a host, nova-compute gets the image from Glance and a port from Neutron, libvirt/KVM boots the VM, cloud-init configures it. |
| Which hypervisor?                           | Usually KVM through libvirt, particularly on Ubuntu.                                                                                                                                  |
| How do the services communicate?            | REST APIs, a message queue (commonly RabbitMQ), a database, and Keystone tokens.                                                                                                      |
| Why OpenStack rather than AWS?              | Control, data sovereignty and regulation, cost at scale, performance, and avoiding lock-in. Typical users: telecoms, research, governments.                                           |
| OpenStack vs Kubernetes?                    | Different layers. OpenStack provides VMs, networks and storage. Kubernetes orchestrates containers. They complement each other: Kubernetes often runs on OpenStack VMs.               |
| What is Ceph's role?                        | A distributed storage back end, commonly behind Cinder, Glance and Nova, giving replicated storage on commodity servers.                                                              |
| What are the challenges?                    | Operational complexity, upgrades, and above all networking.                                                                                                                           |
| What is the AWS equivalent of each service? | Nova is EC2, Neutron is VPC, Cinder is EBS, Swift is S3, Glance is AMIs, Keystone is IAM, Horizon is the console.                                                                     |

**Memory aid for the six services:** _"Nova makes the machine, Neutron wires it, Cinder is its disk, Glance holds the disc image, Keystone checks your badge, Horizon is the front desk."_

---

## 4. Q20: FIPS

### Best sample answer (about 45 seconds)

> "I haven't enabled FIPS mode myself, but I understand what it means and how Ubuntu delivers it. FIPS 140 is NIST's standard for cryptographic modules. When people say 'FIPS-compliant', what really matters is that the software uses a cryptographic module validated through the CMVP, running in its approved mode, which restricts it to approved algorithms and key sizes and runs self-tests at start-up. It's required for US federal systems and their suppliers, and frameworks such as FedRAMP. On Ubuntu, Canonical delivers certified modules through Ubuntu Pro, enabled with `pro enable fips`, with FIPS 140-3 from 22.04 LTS onwards. The practical difficulties are applications that use non-approved algorithms like MD5 or old TLS versions, and software that bundles its own cryptography, such as a statically linked binary, which bypasses the validated module. I've worked with **[TLS configuration / SSH hardening / disk encryption]**, so the ideas of approved algorithms and hardening are familiar."

**Only keep the last sentence if it is true.** Otherwise end after "...bypasses the validated module", then add: "I'd want to try enabling it on a test machine to see how it behaves." (Always honest.)

_Why this works:_ the sentence "validated module, approved mode" is the one that signals you know what the phrase means. The static-linking point shows you can connect topics (your Q6 answer). Naming Ubuntu Pro shows you know Canonical's product.

### The 20-second version

> "Not hands-on. FIPS 140 is the NIST standard for cryptographic modules. 'Compliant' means using a validated module in approved mode, so only approved algorithms and self-tests. It's required for US government work and FedRAMP, and on Ubuntu it comes through Ubuntu Pro."

### If you have genuinely used it

> "Yes. I **[enabled FIPS mode on an Ubuntu VM with Ubuntu Pro / worked on a system that had to meet FedRAMP requirements]**. The practical effects were **[for example, `/proc/sys/crypto/fips_enabled` showing 1, MD5 being refused, and having to check which crypto library each tool used]**. **[One real detail.]**" **[ONLY IF TRUE]**

### Follow-ups you should expect, with crisp answers

| Likely follow-up                      | Your answer                                                                                                                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What does "FIPS-compliant" mean?      | Using a cryptographic module validated through the CMVP, in approved mode. The validation covers the module, not the whole application.                                                                              |
| What does FIPS mode change?           | Only approved algorithms and key sizes are allowed, self-tests run at start-up, an approved random generator is used, and non-approved ones such as MD5 for security, RC4 and DES are refused. Some software breaks. |
| 140-2 vs 140-3?                       | 140-3 is the newer standard. Canonical's page says 140-2 is sunsetting in September 2026, and new systems must use valid 140-3 modules.                                                                              |
| How is it enabled on Ubuntu?          | Through Ubuntu Pro, `pro enable fips` (or `fips-updates`), then a reboot. I'd confirm the exact steps in Canonical's current documentation.                                                                          |
| `fips` vs `fips-updates`?             | `fips` is the strictly certified set. `fips-updates` adds security patches. Certified modules are frozen at submission, so Canonical argues continuous patching matters more than strict binary identity.            |
| How do you check it is on?            | `cat /proc/sys/crypto/fips_enabled` shows `1`. `pro status` shows the service.                                                                                                                                       |
| Why is static linking a FIPS problem? | The binary carries its own unvalidated crypto and bypasses the system's validated module.                                                                                                                            |
| How do containers affect it?          | They use the host's kernel, so the host must be in FIPS mode, and the image's user-space libraries must also be validated.                                                                                           |
| Does FIPS make a system secure?       | No. It validates the cryptography. Security also depends on configuration, patching and access control.                                                                                                              |
| Who needs it?                         | US federal agencies, their contractors, FedRAMP cloud services, CMMC and DISA STIG environments, and many regulated industries.                                                                                      |

**Memory aid:** _"Validated module, approved mode, Ubuntu Pro."_ Three phrases, in that order.

---

## 5. The two-day plan

Each block is time-boxed. The reading is already in this directory. Do it in this order.

### Day 1

| Time   | Task                                                                                  | Output                                       |
| ------ | ------------------------------------------------------------------------------------- | -------------------------------------------- |
| 20 min | Read Lesson 8.5 (WSL), sections 1 to 3 and the follow-up table in `interview-prep.md` | You can explain WSL 1 vs WSL 2 aloud         |
| 20 min | Say the WSL 40-second answer aloud five times. Record it once                         | A recording under 45 seconds                 |
| 60 min | Read Lesson 10.1 (FIPS) fully, then its `interview-prep.md`                           | You can define validated vs compliant        |
| 20 min | Re-read Lesson 5.1 section 6 and 7 (static linking), then link it to FIPS aloud       | One clear sentence connecting the two        |
| 30 min | Say the FIPS 40-second answer aloud five times. Record it                             | A recording under 50 seconds                 |
| 20 min | Optional exercise A or B from section 6                                               | Real, specific experience, only if you do it |
| 15 min | Review: cover the follow-up tables and answer each question aloud                     | A list of any you missed                     |

### Day 2

| Time   | Task                                                                                                                            | Output                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 60 min | Read Lesson 8.4 (OpenStack) fully                                                                                               | You can name the six services and their jobs |
| 20 min | Redraw the launch sequence from memory (Keystone, Nova API, scheduler, Glance, Neutron, libvirt, cloud-init) and say it aloud   | A correct sequence                           |
| 30 min | Say the OpenStack 45-second answer aloud five times. Record it                                                                  | A recording under 50 seconds                 |
| 30 min | Re-read Lessons 8.1 and 8.2 headlines (containers vs VMs, cloud instances) and connect: WSL 2 is a VM, OpenStack Nova makes VMs | Three connected sentences                    |
| 45 min | **Drill:** have someone read you the follow-up tables, or read them yourself and answer aloud without looking                   | Mark each answer clean, shaky or missed      |
| 30 min | Redo the shaky ones. Record all three answers back to back                                                                      | One 2-minute recording                       |
| 15 min | Listen once. Cut filler words and anything that is not true                                                                     | Final versions                               |

### Pass mark

You are ready if you can, without notes:

1. say each 40-second answer in under 50 seconds,
2. answer **seven of the ten** follow-ups for each topic cleanly, and
3. say one sentence that connects each topic to something you already know (WSL to containers, OpenStack to cloud instances, FIPS to static linking).

---

## 6. Optional exercises that give you real experience (only claim what you do)

These make a "hands-on" answer true. They are optional. If you skip them, use the honest "not hands-on" answers above. They need no special skill.

### Exercise A: WSL (about 20 minutes, needs a Windows PC)

You are on a Mac, so you can do this only if you can borrow a Windows 10 or 11 machine. If you cannot, skip it and **do not claim WSL experience**.

1. Open PowerShell and run `wsl --install`, then restart if asked.
2. Open the Ubuntu app, create a user, and run `uname -r` and `cat /etc/os-release`.
3. In PowerShell run `wsl --list --verbose` and note the VERSION column (2).
4. Edit `/etc/wsl.conf` to add `[boot]` and `systemd=true`, run `wsl --shutdown`, reopen Ubuntu, then `systemctl is-system-running`.
5. Compare the speed of `ls` on `~` against `ls /mnt/c/Windows`.
6. **What you can now truthfully say:** "I installed WSL 2 with Ubuntu, enabled systemd through `wsl.conf`, and noticed `/mnt/c` was slower than the Linux filesystem."

### Exercise B: FIPS on a throwaway Ubuntu VM (about 30 minutes)

Use a **disposable** Ubuntu VM (for example one created with Multipass on your Mac, or a free cloud instance). Do **not** do this on a machine you care about, since FIPS mode changes the kernel and needs a reboot.

1. Get a free **Ubuntu Pro** token at ubuntu.com/pro. Canonical states it is free for personal and small-scale commercial use on up to 5 machines.
2. In the VM: `sudo pro attach <your-token>`, then `pro status`.
3. Before enabling: `cat /proc/sys/crypto/fips_enabled` (expect `0`).
4. Enable it, following Canonical's current documentation for your Ubuntu release (the command is `pro enable fips`, and it needs a reboot).
5. After the reboot: `cat /proc/sys/crypto/fips_enabled` (expect `1`). Then try a non-approved algorithm, for example `openssl md5 /etc/hostname`, and note what happens.
6. **What you can now truthfully say:** "I enabled FIPS mode on a test Ubuntu VM with Ubuntu Pro, confirmed it through `fips_enabled`, and saw that non-approved algorithms were refused." Describe only what you actually observed.

### Exercise C: OpenStack (optional, heavier)

A real OpenStack deployment needs a machine with generous RAM and disk, and it takes time. If you want it, follow Canonical's current OpenStack quickstart for a single-node test cloud, and treat it as a stretch goal. If you do not do it, the honest answer above is a strong one. **A lighter alternative that is completely honest:** trace the launch sequence on paper using the lesson's diagram and compare it with launching an EC2 or other cloud instance if you have done that.

### Always say exactly what you did

- Good: "I did a short hands-on exercise: I enabled FIPS mode on a test VM and checked it. I haven't run it in production."
- Not good: "I've worked with FIPS-compliant systems." (It claims more than you did.)

---

## 7. Rules for these three answers

| Do                                                                                                                        | Do not                                                                    |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Start with an honest status in one sentence                                                                               | Say "yes" to something you only read about                                |
| Give the mechanism, not just the name                                                                                     | List product names with no explanation                                    |
| Use the **exact** words: "validated module", "approved mode", "real Linux kernel in a lightweight VM", "open-source IaaS" | Invent version numbers, certificate numbers or commands you are unsure of |
| Say "I'd confirm the exact command in the documentation" when unsure                                                      | Guess confidently and be wrong                                            |
| Connect to what you do know (containers, cloud instances, static linking)                                                 | Apologise or sound defensive                                              |
| Keep each answer to 40 seconds, then stop                                                                                 | Fill silence with extra claims                                            |
| Say "I'd be keen to try it" and mean it                                                                                   | Over-promise expertise                                                    |

**If the interviewer asks something you do not know:** "I'm not certain about that detail. My understanding is **[what you do know]**, and I'd check the documentation to be sure." This is a strong answer. It shows judgement.

---

## 8. Self-check before the interview

<details>
<summary>1. WSL 1 vs WSL 2 in one sentence each?</summary>

WSL 1 translates Linux system calls to Windows and has no Linux kernel. WSL 2 runs a real Linux kernel in a lightweight VM that Windows manages.
</details>

<details>
<summary>2. Name the OpenStack services for compute, networking, block storage, images and identity.</summary>

Nova, Neutron, Cinder, Glance, Keystone.
</details>

<details>
<summary>3. What does "FIPS-compliant" mean in one sentence?</summary>

Using a cryptographic module validated through the CMVP, running in approved mode.
</details>

<details>
<summary>4. Why is a statically linked binary a FIPS problem?</summary>

It carries its own unvalidated crypto and bypasses the system's validated module.
</details>

<details>
<summary>5. What is the line you say if you have not used the technology?</summary>

"I haven't used it hands-on, but I understand how it works," followed by the mechanism, a practical point and a bridge.
</details>

<details>
<summary>6. How does each topic connect to something you already know?</summary>

WSL 2 is a lightweight VM (containers vs VMs). OpenStack Nova creates the VMs behind cloud instances. FIPS ties to static linking and containers.
</details>
