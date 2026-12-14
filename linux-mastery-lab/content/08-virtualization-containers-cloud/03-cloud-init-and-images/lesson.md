# Lesson 8.3: Cloud Images and cloud-init

> **Syllabus topic (supports Q15):** cloud images and Ubuntu AMIs, cloud-init, metadata and user data, why SSH availability does not mean initialisation is finished, image portability, locating failures, testing an image before publishing.
> **Priority:** Medium. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 8.2 (cloud instances).

## What you will be able to do after this lesson

- Explain what a cloud image is and how it differs from an installer ISO.
- Explain what cloud-init does, and the idea of metadata and user data.
- Describe the boot-to-ready sequence, and why SSH can work before setup finishes.
- Locate where a failure happened (launch, boot, initialisation, application).
- Describe how an image is tested before being published.

---

## 1. The problem: thousands of identical machines that must all be different

A cloud provider needs to launch thousands of servers a minute. They should all start from the same tested operating system, yet each one must end up different: its own name, its own network settings, **your** SSH key, **your** software. Installing each one by hand from an installer disc is impossible.

The solution has two parts:

1. A **cloud image**: a pre-built, generic disk with Ubuntu already installed, ready to boot. Every instance starts as a copy of it.
2. Inside that image, a small agent called **cloud-init**. It wakes up on the first boot, asks the cloud "who am I and what should I become?", and then **personalises** the machine.

> **Analogy** Think of a flat-pack wardrobe that assembles itself on arrival. Every box leaving the factory is identical (the image). Inside is a little robot (cloud-init) that reads the delivery note (metadata and user data) and builds the wardrobe to that customer's order. The analogy breaks in one place: the robot keeps working after you are allowed into the room, which is the gotcha in section 4.

> **Key idea** A cloud image is a ready-made bootable disk. cloud-init is the first-boot agent that customises each new instance using information from the cloud.

---

## 2. Cloud images

An **installer ISO** is the disc image you use to install Linux on a laptop: it starts an installer that asks questions and writes the operating system to the disk. A **cloud image** skips all of that: the operating system is already installed on it.

|                 | Installer ISO                               | Cloud image                                       |
| --------------- | ------------------------------------------- | ------------------------------------------------- |
| Purpose         | Install an OS onto a machine, interactively | A pre-installed OS to **boot directly**           |
| Size            | Larger, includes the installer              | Small, minimal, often a few hundred MB compressed |
| Customisation   | During install, by a person                 | At first boot, by **cloud-init**, automatically   |
| Typical formats | ISO                                         | qcow2, raw, VMDK, VHD, or a cloud-specific format |

- **Ubuntu AMIs** (Amazon Machine Images) are official Ubuntu images published by Canonical for Amazon EC2. Other clouds have their own image formats and listings (Azure, Google, OpenStack Glance).
- Cloud images come in **multiple architectures** (amd64 and arm64, for example Graviton instances). An image is built for **one CPU architecture**, so a program or image for amd64 does not run on arm64 without being rebuilt or emulated.
- Images typically contain a **cloud-specific kernel flavour** (for example `-aws`, `-azure`), the cloud-init package, and drivers for that platform's virtual hardware.
- **Portability:** the _same_ Ubuntu image family works across clouds because cloud-init abstracts the differences, but a **bootable disk image** is built per platform, with the right kernel, drivers and bootloader configuration. Moving a VM between clouds usually means using that cloud's image, then reapplying configuration, and not copying a running disk.

> **Try it** In the [playground](/playground), run `uname -m` and `uname -r`. The first prints the CPU architecture the system was built for (`x86_64` is what Ubuntu calls amd64). The second prints the kernel release; on a real cloud instance, its suffix shows the flavour, such as `-aws`.

---

## 3. cloud-init

cloud-init is the industry-standard tool that initialises a cloud instance on first boot, by reading configuration from the cloud platform and applying it.

### Metadata and user data

cloud-init needs two kinds of information. The names sound alike, so fix them now: **metadata** is what the cloud knows about the instance; **user data** is what **you** asked for.

|             | Metadata                                                                                                                         | User data                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Provided by | The **cloud platform**                                                                                                           | **You**, when launching                          |
| Contains    | Instance ID, hostname, network configuration, public SSH keys, availability zone, instance type                                  | A **script or configuration** you want to run    |
| Where       | A **metadata service**, at a link-local address such as `169.254.169.254` on EC2 and many clouds, or a config drive on OpenStack | Passed at launch (a field in the console or API) |

Two terms from that table:

- A **link-local address** is one that works only on the local network link and is never routed further. `169.254.169.254` answers only from inside the instance, so each instance sees its own metadata.
- A **config drive** is a small read-only virtual disk attached to the instance that carries the same information as a file, for clouds or networks where a metadata service is not used.

**Datasources** are how cloud-init finds this information: EC2, OpenStack (metadata service or ConfigDrive), Azure, GCE, NoCloud (a local file or ISO, handy for testing) and others. cloud-init detects which cloud it is on.

### What you can put in user data

Here is a typical piece of user data. Read it as a shopping list for the new machine:

```yaml
#cloud-config
hostname: web-01
users:
  - default
  - name: asha
    ssh_authorized_keys:
      - ssh-ed25519 AAAA... asha@laptop
    sudo: ALL=(ALL) NOPASSWD:ALL
packages:
  - nginx
runcmd:
  - systemctl enable --now nginx
```

- `#cloud-config` on the first line marks a **YAML** document of declarative settings (users, packages, files, commands). YAML is a text format where indentation shows structure, so spaces matter.
- `- default` keeps the image's default user (`ubuntu` on Ubuntu images). The next entry adds `asha` with her SSH public key.
- A user-data script beginning `#!/bin/bash` is instead run as a **shell script**, as root, once, late in the first boot.
- You can combine several parts (MIME multipart).

> **Common mistake** Leaving out `- default` under `users:`. When you list users, that list replaces the default one, so the `ubuntu` user is not created and the key the cloud injected for it has nowhere to go. If you still want to log in as `ubuntu`, start the list with `- default`.

### What it sets up on a typical Ubuntu cloud instance

Hostname, the default user (`ubuntu` on Ubuntu images), your **SSH public key** (which is why you can log in), network configuration, resizing the disk to fill the volume, package installation, running your scripts, and disabling password login by default.

---

## 4. The boot-to-ready sequence

cloud-init does not run as one block. It runs in **stages**, each a `systemd` service placed at a different point in the boot, because some work must happen before the network is up and some needs the network.

```mermaid title="From launch to ready"
flowchart LR
  A["Launch: VM created from image"] --> B["Boot: firmware, kernel, systemd"]
  B --> L["cloud-init local"]
  L --> N["cloud-init network"]
  N --> S["SSH logins work"]
  N --> C["cloud-init config"]
  C --> F["cloud-init final"]
  F --> R["Ready: status done"]
```

| Stage              | Roughly what happens                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **detect**         | Very early, a small systemd generator decides whether cloud-init should run at all, and which datasource is likely                                              |
| **local**          | Before the network is up: find a local datasource (such as a config drive), write the network configuration                                                     |
| **network** (init) | After networking is up: fetch metadata and user data, then run the "init" modules: grow the disk, set the hostname, write files, create users, install SSH keys |
| **config**         | Configuration modules: apt sources, locale, timezone, time sync, passwords; `runcmd` commands are prepared here                                                 |
| **final**          | Last: package installs, your scripts and `runcmd` commands, anything slow                                                                                       |

### Worked example: where each line of the user data runs

Take the `#cloud-config` from section 3 and follow it through the stages:

1. **network stage**: `hostname: web-01` is applied, and `users:` creates `ubuntu` and `asha` and installs `asha`'s SSH key.
2. **SSH logins work**: the users and keys exist, so `asha` could log in at this moment.
3. **config stage**: `runcmd` is turned into a script, but not run yet.
4. **final stage**: `packages:` installs nginx, then the `runcmd` script runs `systemctl enable --now nginx`.
5. cloud-init records that it is **done**.

Between steps 2 and 5, a person (or a deploy tool) can be logged in while nginx is not yet installed.

### The most common gotcha: SSH works before setup is finished

SSH logins work as soon as the network stage has created the users and installed the keys, so you may be able to **log in while cloud-init is still working** in its later stages, for example still installing packages from your user data. The login succeeding therefore **does not prove the instance is fully initialised**.

Practical fixes:

- Wait for completion: `cloud-init status --wait` (it blocks until done and reports `status: done` or `error`).
- In automation, **poll cloud-init status** or use a readiness signal rather than "SSH answered".
- Do not start deploying onto a machine before it reports done.

> **Try it** cloud-init is not modelled in the playground. On a real Ubuntu cloud instance (or a local VM started with `multipass launch --cloud-init user-data.yaml`), run `cloud-init status --long` straight after logging in, then `cloud-init status --wait`, and read the end of the output log with `tail /var/log/cloud-init-output.log` (see [`tail`](/commands/tail)).

---

## 5. Locating a failure: where did it go wrong?

Think in stages, from the outside in. Each stage can only fail if the one before it succeeded, so start at the top.

| Stage                                                 | Symptoms                                                                              | Where to look                                                                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Launch** (the cloud could not create it)         | No instance, or "failed" in the console. Quota, capacity, wrong image, key or network | Cloud console and API events. Provider limits                                                                                         |
| **2. Boot** (the VM did not start properly)           | Never reaches the network, no SSH, instance status checks fail                        | **Console output / serial console** (`get-console-output`), bootloader and kernel messages. Wrong architecture, bad image, disk issue |
| **3. Initialisation** (cloud-init failed or is stuck) | You can log in, but the user is missing, the key does not work, scripts did not run   | `cloud-init status --long`, `/var/log/cloud-init.log`, `/var/log/cloud-init-output.log`, `cloud-init analyze show`                    |
| **4. Application** (your software)                    | The system is fine but the service is not working                                     | [`systemctl`](/commands/systemctl) `status`, [`journalctl`](/commands/journalctl) `-u service`, application logs                      |

Reading from the first stage forward prevents wasted effort: there is no point debugging a service if the instance never finished booting.

The two cloud-init logs answer different questions:

| Log                              | What it holds                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------ |
| `/var/log/cloud-init.log`        | cloud-init's own detailed log: which datasource, which modules ran, and any tracebacks           |
| `/var/log/cloud-init-output.log` | The printed output of your commands and scripts, so a failing `apt` or script error appears here |

Typical cloud-init-related causes: a **YAML syntax error** in `#cloud-config`, a script that fails (check the exit code), no network to fetch packages, wrong datasource detection, or an image baked from an instance that was **not cleaned**, so it carries the old instance's state (cache, logs, machine ID). (`cloud-init clean` resets state before baking an image.)

Useful commands: `cloud-init status --wait`, `cloud-init status --long`, `cloud-init schema --config-file file` (validate), `cloud-init collect-logs`, `cloud-init clean --logs`.

> **Common mistake** Fixing a broken service by hand on a running instance, then forgetting the user data. The next instance launched from the same user data fails the same way. Fix the cause in the user data (validate it with `cloud-init schema --config-file`), and launch again.

---

## 6. Testing an image before publishing it

A good image pipeline tests the image **as a launched instance**, not just as a file:

| Test                                                       | Question it answers                                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Boots** on each target platform and architecture         | Does it start at all?                                                                                               |
| **cloud-init completes** with `status: done` and no errors | Does first-boot configuration work, including with sample user data?                                                |
| **SSH key injection** works                                | Can the owner log in?                                                                                               |
| **Network** and DNS work, time sync is correct             | Basic connectivity                                                                                                  |
| **Disk grows** to fit the volume                           | The root filesystem uses the provisioned size                                                                       |
| **Security checks**                                        | Updates applied, no leftover keys, no default passwords, no leftover logs or machine IDs, hardening profile applied |
| **Package and kernel versions** are as expected            | The image is what was intended                                                                                      |
| **Reboot test**                                            | Survives a restart, and cloud-init does not rerun per-instance steps wrongly                                        |
| **Clean state**                                            | `cloud-init clean`, remove SSH host keys and empty `/etc/machine-id`, so every instance generates its own           |

Publishing a broken image affects every user who launches it, so these checks are automated and run on each build.

> **Key idea** An image is never tested by looking at the file. It is tested by launching it, the same way every customer will.

---

## 7. Common misconceptions

| What people say                                | What is true                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| "I can SSH in, so it is ready."                | SSH can start before cloud-init finishes. Check `cloud-init status --wait`.                 |
| "cloud-init runs on every boot."               | Most of it runs **once per instance** (keyed by instance ID). A few modules run every boot. |
| "User data and metadata are the same."         | Metadata is from the cloud. User data is from you.                                          |
| "An image is portable to every cloud and CPU." | Images are built per platform and per architecture.                                         |
| "A cloud image is the same as an ISO."         | It is a pre-installed disk meant to boot directly.                                          |
| "cloud-init is only for AWS."                  | It supports many clouds, OpenStack, Azure, GCE, and local NoCloud.                          |

---

## 8. Tell it like this

**Step 1.**

> "A cloud image is a pre-built, generic bootable disk, like an Ubuntu AMI, and cloud-init is the agent in it that personalises each instance on first boot. It reads metadata from the cloud, such as the instance ID, hostname, network and public SSH key, and user data supplied by the user, such as a `#cloud-config` YAML or a script, and then sets up users, keys, packages and commands."

**Step 2.**

> "One gotcha is that SSH can start before cloud-init has finished, so being able to log in doesn't mean the instance is fully set up. I'd wait with `cloud-init status --wait`. And when something fails I'd locate it by stage: launch in the cloud console, boot in the console output, initialisation in `/var/log/cloud-init.log`, and then the application's own logs."

Total: about 50 seconds.

---

## 9. Self-test

<details>
<summary>1. What is cloud-init?</summary>

A first-boot agent that configures a cloud instance using metadata and user data from the platform.
</details>

<details>
<summary>2. Metadata versus user data?</summary>

Metadata comes from the cloud (instance ID, hostname, network, keys). User data is supplied by you (scripts or `#cloud-config`).
</details>

<details>
<summary>3. Why does SSH availability not prove the instance is ready?</summary>

SSH logins work as soon as the network stage has created users and installed keys, before cloud-init's config and final stages finish. Use `cloud-init status --wait`.
</details>

<details>
<summary>4. Where are cloud-init logs?</summary>

`/var/log/cloud-init.log` (cloud-init's own log) and `/var/log/cloud-init-output.log` (the output of your commands and scripts).
</details>

<details>
<summary>5. Name the four stages of troubleshooting a failed launch.</summary>

Launch (cloud API), boot (console output), initialisation (cloud-init logs), application (service logs).
</details>

<details>
<summary>6. Why can't you run an amd64 image on an arm64 instance?</summary>

Images and binaries are built for a CPU architecture. They need to be rebuilt or emulated.
</details>

<details>
<summary>7. Your user data installs nginx. Twenty seconds after launch you log in, and <code>systemctl status nginx</code> says the unit could not be found. Is the image broken? What do you do first?</summary>

Probably not. Package installs run in cloud-init's final stage, which can still be running after SSH starts. Run `cloud-init status --wait`. If it ends in `done`, check again; if it ends in `error`, read `/var/log/cloud-init-output.log` and `/var/log/cloud-init.log`.
</details>

<details>
<summary>8. Your <code>#cloud-config</code> lists only one user, <code>asha</code>. After launch, logging in as <code>ubuntu</code> fails. Why?</summary>

Listing users replaces the default user unless the list includes `- default`. The `ubuntu` account was never created, so the cloud's key for it was not installed either.
</details>

<details>
<summary>9. Why must you run <code>cloud-init clean</code> (and reset host keys and the machine ID) before saving an instance as a new image?</summary>

Otherwise every instance launched from the image inherits the old instance's state: its cloud-init records and logs, its machine ID and possibly its SSH host keys. Instances could then look like the same machine, share host keys (a security problem), or skip first-boot steps.
</details>

---

## 10. One-paragraph summary

A cloud image is a pre-built bootable disk, such as an Ubuntu AMI, and cloud-init is the first-boot agent that personalises each instance. It reads metadata from the cloud (instance ID, hostname, network, SSH keys) and user data from you (a `#cloud-config` or script), and works through local, network, config and final stages. SSH may be available before it finishes, so wait with `cloud-init status --wait`. Troubleshoot by stage (launch, boot, initialisation, application), and test images by launching them, checking cloud-init completes, keys work, and state is clean, before publishing.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 8.4 (OpenStack).
