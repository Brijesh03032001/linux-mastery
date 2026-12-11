# Lesson 8.3: Cloud Images and cloud-init

> **Syllabus topic (supports Q15):** cloud images and Ubuntu AMIs, cloud-init, metadata and user data, why SSH availability does not mean initialisation is finished, image portability, locating failures, testing an image before publishing.
> **Priority:** Medium. **Reading time:** about 20 minutes.
> **Builds on:** Lesson 8.2 (cloud instances).

## What you will be able to do after this lesson

- Explain what a cloud image is and how it differs from an installer ISO.
- Explain what cloud-init does, and the idea of metadata and user data.
- Describe the boot-to-ready sequence, and why SSH can work before setup finishes.
- Locate where a failure happened (launch, boot, initialisation, application).
- Describe how an image is tested before being published.

---

## 1. Start with a flat-pack wardrobe that assembles itself on arrival

A cloud provider needs to launch thousands of identical servers, yet each one must end up different: its own name, its own network settings, your SSH key, your software. Installing each by hand from an ISO is impossible.

So the provider uses a **cloud image**: a pre-built, generic disk with Ubuntu already installed, ready to boot. And inside it there is a small agent, **cloud-init**, that wakes up on the first boot, asks the cloud "who am I and what should I become?", and then **personalises** the machine.

> **A cloud image is a ready-made bootable disk. cloud-init is the first-boot agent that customises each new instance using information from the cloud.**

---

## 2. Cloud images

| | Installer ISO | Cloud image |
|---|---|---|
| Purpose | Install an OS onto a machine, interactively | A pre-installed OS to **boot directly** |
| Size | Larger, includes the installer | Small, minimal, often a few hundred MB compressed |
| Customisation | During install, by a person | At first boot, by **cloud-init**, automatically |
| Typical formats | ISO | qcow2, raw, VMDK, VHD, or a cloud-specific format |

- **Ubuntu AMIs** are official Ubuntu images published by Canonical for Amazon EC2. Other clouds have their own image formats and listings (Azure, Google, OpenStack Glance).
- Cloud images come in **multiple architectures** (amd64 and arm64, for example Graviton instances). An image is built for **one CPU architecture**, so a program or image for amd64 does not run on arm64 without being rebuilt or emulated.
- Images typically contain a **cloud-specific kernel flavour** (for example `-aws`, `-azure`), the cloud-init package, and drivers for that platform's virtual hardware.
- **Portability:** the *same* Ubuntu image family works across clouds because cloud-init abstracts the differences, but a **bootable disk image** is built per platform, with the right kernel, drivers and bootloader configuration. Moving a VM between clouds usually means using that cloud's image, then reapplying configuration, and not copying a running disk.

---

## 3. cloud-init

> cloud-init is the industry-standard tool that initialises a cloud instance on first boot, by reading configuration from the cloud platform and applying it.

### Metadata and user data

| | Metadata | User data |
|---|---|---|
| Provided by | The **cloud platform** | **You**, when launching |
| Contains | Instance ID, hostname, network configuration, public SSH keys, availability zone, instance type | A **script or configuration** you want to run |
| Where | A **metadata service**, at a link-local address such as `169.254.169.254` on EC2 and many clouds, or a config drive on OpenStack | Passed at launch (a field in the console or API) |

**Datasources** are how cloud-init finds this information: EC2, OpenStack (metadata service or ConfigDrive), Azure, GCE, NoCloud (a local file or ISO, handy for testing) and others. cloud-init detects which cloud it is on.

### What you can put in user data

```yaml
#cloud-config
hostname: web-01
users:
  - name: asha
    ssh_authorized_keys:
      - ssh-ed25519 AAAA... asha@laptop
    sudo: ALL=(ALL) NOPASSWD:ALL
packages:
  - nginx
runcmd:
  - systemctl enable --now nginx
```

- `#cloud-config` starts a **YAML** document of declarative settings (users, packages, files, commands).
- A user-data script beginning `#!/bin/bash` is run as a **shell script**.
- You can combine several parts (MIME multipart).

### What it sets up on a typical Ubuntu cloud instance

Hostname, the default user (`ubuntu` on Ubuntu images), your **SSH public key** (which is why you can log in), network configuration, resizing the disk to fill the volume, package installation, running your scripts, and disabling password login by default.

---

## 4. The boot-to-ready sequence

![From launch to ready](diagrams/cloud-init-stages.png)

cloud-init runs in stages hooked into `systemd`:

| Stage | Roughly what happens |
|---|---|
| **local** | Early, before the network is up: detect the datasource, apply local settings |
| **network** (init) | After networking is up: fetch metadata and user data, write network configuration |
| **config** | Configuration modules: users, SSH keys, apt settings, files |
| **final** | Last: your scripts and commands, package installs, anything slow |

### The most common gotcha: SSH works before setup is finished

`sshd` starts early in the boot, so you may be able to **log in while cloud-init is still working** in its later stages, for example still installing packages from your user data. The login succeeding therefore **does not prove the instance is fully initialised**.

Practical fixes:
- Wait for completion: `cloud-init status --wait` (it blocks until done and reports `status: done` or `error`).
- In automation, **poll cloud-init status** or use a readiness signal rather than "SSH answered".
- Do not start deploying onto a machine before it reports done.

---

## 5. Locating a failure: where did it go wrong?

Think in stages, from the outside in.

| Stage | Symptoms | Where to look |
|---|---|---|
| **1. Launch** (the cloud could not create it) | No instance, or "failed" in the console. Quota, capacity, wrong image, key or network | Cloud console and API events. Provider limits |
| **2. Boot** (the VM did not start properly) | Never reaches the network, no SSH, instance status checks fail | **Console output / serial console** (`get-console-output`), bootloader and kernel messages. Wrong architecture, bad image, disk issue |
| **3. Initialisation** (cloud-init failed or is stuck) | You can log in, but the user is missing, the key does not work, scripts did not run | `cloud-init status --long`, `/var/log/cloud-init.log`, `/var/log/cloud-init-output.log`, `cloud-init analyze show` |
| **4. Application** (your software) | The system is fine but the service is not working | `systemctl status`, `journalctl -u service`, application logs |

Reading from the first stage forward prevents wasted effort: there is no point debugging a service if the instance never finished booting.

Typical cloud-init-related causes: a **YAML syntax error** in `#cloud-config`, a script that fails (check the exit code), no network to fetch packages, wrong datasource detection, or an instance that was **cloned from an already-initialised image** so per-instance steps do not rerun. (`cloud-init clean` resets state before baking an image.)

Useful commands: `cloud-init status --wait`, `cloud-init status --long`, `cloud-init schema --config-file file` (validate), `cloud-init collect-logs`, `cloud-init clean --logs`.

---

## 6. Testing an image before publishing it

A good image pipeline tests the image **as a launched instance**, not just as a file:

| Test | Question it answers |
|---|---|
| **Boots** on each target platform and architecture | Does it start at all? |
| **cloud-init completes** with `status: done` and no errors | Does first-boot configuration work, including with sample user data? |
| **SSH key injection** works | Can the owner log in? |
| **Network** and DNS work, time sync is correct | Basic connectivity |
| **Disk grows** to fit the volume | The root filesystem uses the provisioned size |
| **Security checks** | Updates applied, no leftover keys, no default passwords, no leftover logs or machine IDs, hardening profile applied |
| **Package and kernel versions** are as expected | The image is what was intended |
| **Reboot test** | Survives a restart, and cloud-init does not rerun per-instance steps wrongly |
| **Clean state** | `cloud-init clean`, remove SSH host keys and machine-id, so every instance generates its own |

Publishing a broken image affects every user who launches it, so these checks are automated and run on each build.

---

## 7. Common misconceptions

| What people say | What is true |
|---|---|
| "I can SSH in, so it is ready." | SSH can start before cloud-init finishes. Check `cloud-init status --wait`. |
| "cloud-init runs on every boot." | Most of it runs **once per instance** (keyed by instance ID). A few modules run every boot. |
| "User data and metadata are the same." | Metadata is from the cloud. User data is from you. |
| "An image is portable to every cloud and CPU." | Images are built per platform and per architecture. |
| "A cloud image is the same as an ISO." | It is a pre-installed disk meant to boot directly. |
| "cloud-init is only for AWS." | It supports many clouds, OpenStack, Azure, GCE, and local NoCloud. |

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

`sshd` starts early, before cloud-init's later stages finish. Use `cloud-init status --wait`.
</details>

<details>
<summary>4. Where are cloud-init logs?</summary>

`/var/log/cloud-init.log` and `/var/log/cloud-init-output.log`.
</details>

<details>
<summary>5. Name the four stages of troubleshooting a failed launch.</summary>

Launch (cloud API), boot (console output), initialisation (cloud-init logs), application (service logs).
</details>

<details>
<summary>6. Why can't you run an amd64 image on an arm64 instance?</summary>

Images and binaries are built for a CPU architecture. They need to be rebuilt or emulated.
</details>

---

## 10. One-paragraph summary

A cloud image is a pre-built bootable disk, such as an Ubuntu AMI, and cloud-init is the first-boot agent that personalises each instance. It reads metadata from the cloud (instance ID, hostname, network, SSH keys) and user data from you (a `#cloud-config` or script), and works through local, network, config and final stages. SSH may be available before it finishes, so wait with `cloud-init status --wait`. Troubleshoot by stage (launch, boot, initialisation, application), and test images by launching them, checking cloud-init completes, keys work, and state is clean, before publishing.

**Next:** Phase 3 and 4 supporting lessons, then case studies and mock interviews.
