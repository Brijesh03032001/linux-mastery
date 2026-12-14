# Cheat Sheet: Cloud Images and cloud-init

## The answer in one line

**A cloud image is a pre-built bootable disk. cloud-init is the first-boot agent that personalises each instance from cloud metadata and your user data.**

## Metadata vs user data

|          | Metadata                                                | User data                                    |
| -------- | ------------------------------------------------------- | -------------------------------------------- |
| From     | The cloud                                               | You                                          |
| Contains | Instance ID, hostname, network, public SSH key, zone    | `#cloud-config` YAML or `#!/bin/bash` script |
| Where    | `169.254.169.254` endpoint, or config drive (OpenStack) | Launch parameter                             |

**Datasources:** EC2, OpenStack, Azure, GCE, NoCloud (local test).

## Stages (mostly **once per instance**, keyed by instance ID)

| Stage   | Does                                                                                          |
| ------- | --------------------------------------------------------------------------------------------- |
| detect  | Generator decides whether cloud-init runs                                                     |
| local   | Before network: local datasource, write network config                                        |
| network | Fetch metadata + user data; grow disk, hostname, files, **users, SSH keys** → SSH logins work |
| config  | apt, locale, timezone, time sync, passwords; prepares `runcmd`                                |
| final   | **Packages**, your scripts, `runcmd` → `status: done`                                         |

## `#cloud-config` example

```yaml
#cloud-config
hostname: web-01
users:
  - default # keep the 'ubuntu' user
  - name: asha
    ssh_authorized_keys: [ssh-ed25519 AAAA...]
packages: [nginx]
runcmd:
  - systemctl enable --now nginx
```

## Key gotcha

**SSH can work before cloud-init is finished.** Use `cloud-init status --wait`.

## Troubleshooting by stage

| Stage       | Look at                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Launch      | Cloud console, API events, quotas                                                                                                   |
| Boot        | Serial/console output                                                                                                               |
| Init        | `cloud-init status --long`, `/var/log/cloud-init.log` (cloud-init itself), `/var/log/cloud-init-output.log` (your commands' output) |
| Application | `systemctl status`, `journalctl -u`                                                                                                 |

Common causes: YAML error, failing script, no network, wrong datasource, image baked without cleaning, `users:` without `- default`.

## Commands

| Command                             | Meaning                                                |
| ----------------------------------- | ------------------------------------------------------ |
| `cloud-init status --wait`          | Block until finished; prints `status: done` or `error` |
| `cloud-init status --long`          | Status with stage and error detail                     |
| `cloud-init schema --config-file f` | Validate user data before launching                    |
| `cloud-init analyze show`           | Time taken by each stage and module                    |
| `cloud-init collect-logs`           | Bundle logs for a bug report                           |
| `cloud-init clean --logs`           | Reset state before baking an image                     |

## Image facts

Per platform and per architecture (amd64, arm64). Kernel flavour (`-aws`, `-azure`). Ubuntu default user `ubuntu`. Clean before baking: `cloud-init clean`, remove host keys, empty `/etc/machine-id`.

## Pre-publish tests

Boots on each platform/arch · cloud-init done with no errors · key injection · network and time · disk grows · security checks · reboot test · clean state.

## Do not say

- "SSH works so it is ready."
- "Images are portable to every cloud and CPU."
