# Interview Prep: Cloud Images and cloud-init (supports Q15)

## Likely questions (not asked verbatim in your interview, but common follow-ups to Q15)

**Q. What is cloud-init and what does it do?**
The standard first-boot initialisation tool for cloud instances. It detects the cloud (the datasource), reads metadata and user data, and configures the instance: hostname, users, SSH keys, network, packages and your scripts.

**Q. What are metadata and user data?**
Metadata is information from the cloud (instance ID, hostname, network, public keys), served from a metadata endpoint such as `169.254.169.254` or a config drive. User data is what you supply at launch, a `#cloud-config` YAML or a script.

**Q. How do you get your SSH key onto an instance?**
The cloud passes your public key in the metadata and cloud-init installs it in the default user's `authorized_keys`.

**Q. I can SSH in, but my user-data script has not run. Why?**
cloud-init may still be running, since SSH starts earlier. Check `cloud-init status --long` and wait with `cloud-init status --wait`. If it finished with an error, read `/var/log/cloud-init.log` and `/var/log/cloud-init-output.log`.

**Q. Where do you look when an instance fails to launch or boot?**
By stage: the cloud console and API events for launch errors, the serial console output for boot problems, the cloud-init logs for initialisation, and the application logs last.

**Q. How would you test an image before publishing it?**
Launch it on each target platform and architecture, check it boots, cloud-init finishes with `status: done`, key injection and networking work, the disk resizes, security checks pass, and the image is clean (no leftover keys, machine ID or logs). Automate it on every build.

**Q. Why does an image need cleaning before it is saved?**
So each new instance generates its own host keys and machine ID, and cloud-init treats it as a fresh instance. Use `cloud-init clean`, and remove host keys and `machine-id`.

**Q. Can you run the same image on any cloud or CPU?**
No. Images are built per platform and per architecture (amd64, arm64). cloud-init lets the same Ubuntu image family work on many clouds, but the disk image itself matches the platform.

**Q. What is a datasource?**
The mechanism cloud-init uses to find its metadata and user data for a particular platform: EC2, OpenStack, Azure, GCE, NoCloud and others.

**Q. Does cloud-init run on every boot?**
Mostly once per instance, keyed by the instance ID. Some modules are configured to run on every boot.

**Q. What is the default user on an Ubuntu cloud image?**
`ubuntu`. On Amazon Linux it is `ec2-user`. It depends on the image.

---

## Narrated answer (about 50 seconds)

> "A cloud image is a pre-built, generic bootable disk, like an Ubuntu AMI, and cloud-init is the agent in it that personalises each instance on first boot. It reads metadata from the cloud, such as the instance ID, hostname, network and public SSH key, and user data supplied by the user, such as a `#cloud-config` YAML or a script, and then sets up users, keys, packages and commands. One gotcha is that SSH can start before cloud-init has finished, so being able to log in doesn't mean the instance is fully set up. I'd wait with `cloud-init status --wait`. And when something fails I'd locate it by stage: launch in the cloud console, boot in the console output, initialisation in the cloud-init logs, and then the application's own logs."

## Traps to avoid

| Trap                                | Say this instead                              |
| ----------------------------------- | --------------------------------------------- |
| "SSH works so it's ready."          | "SSH can start before cloud-init finishes."   |
| Mixing up metadata and user data    | "Metadata from the cloud, user data from me." |
| "Images work on any cloud and CPU." | "Per platform and architecture."              |

## If you blank out

> "cloud-init configures a new cloud instance on first boot from metadata and user data. SSH may work before it finishes."
