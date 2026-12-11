# Cheat Sheet: Cloud Images and cloud-init

## The answer in one line
**A cloud image is a pre-built bootable disk. cloud-init is the first-boot agent that personalises each instance from cloud metadata and your user data.**

![Stages](diagrams/cloud-init-stages.png)

## Metadata vs user data

| | Metadata | User data |
|---|---|---|
| From | The cloud | You |
| Contains | Instance ID, hostname, network, public SSH key, zone | `#cloud-config` YAML or `#!/bin/bash` script |
| Where | `169.254.169.254` endpoint, or config drive (OpenStack) | Launch parameter |

**Datasources:** EC2, OpenStack, Azure, GCE, NoCloud (local test).

## Stages
local → network → config → final. Mostly **once per instance** (instance-ID keyed).

## `#cloud-config` example

```yaml
#cloud-config
hostname: web-01
users:
  - name: asha
    ssh_authorized_keys: [ssh-ed25519 AAAA...]
packages: [nginx]
runcmd:
  - systemctl enable --now nginx
```

## Key gotcha
**SSH can work before cloud-init is finished.** Use `cloud-init status --wait`.

## Troubleshooting by stage

| Stage | Look at |
|---|---|
| Launch | Cloud console, API events, quotas |
| Boot | Serial/console output |
| Init | `cloud-init status --long`, `/var/log/cloud-init.log`, `/var/log/cloud-init-output.log` |
| Application | `systemctl status`, `journalctl -u` |

Common causes: YAML error, failing script, no network, wrong datasource, cloned initialised image.

## Commands
`cloud-init status --wait` · `status --long` · `schema --config-file f` · `collect-logs` · `clean --logs`.

## Image facts
Per platform and per architecture (amd64, arm64). Kernel flavour (`-aws`, `-azure`). Ubuntu default user `ubuntu`. Clean before baking: `cloud-init clean`, remove host keys and machine-id.

## Pre-publish tests
Boots on each platform/arch · cloud-init done with no errors · key injection · network and time · disk grows · security checks · reboot test · clean state.

## Do not say
- "SSH works so it is ready."
- "Images are portable to every cloud and CPU."
