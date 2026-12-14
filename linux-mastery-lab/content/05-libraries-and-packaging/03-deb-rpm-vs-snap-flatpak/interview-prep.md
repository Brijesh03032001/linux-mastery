# Interview Prep: deb/rpm vs Snap/Flatpak (Q16)

## The question, word for word

> "What is the difference between traditional Debian or RPM packaging and more modern approaches such as Snap or Flatpak?"

**Type:** "A vs B". Core theme: **who owns the dependencies**, plus isolation and updates. Expect extra depth on **Snap**, since Canonical makes it.

**What the interviewer is listening for:** shared libraries vs bundled dependencies, distribution coupling, sandboxing, update model, and a fair view of the trade-offs including criticisms.

---

## The 30-second answer

> "Traditional deb and rpm packages use the system's shared libraries, are built for a specific distribution release, and install into the system as root, with security fixes applied centrally by the distribution. Snap and Flatpak bundle their own dependencies or a shared runtime and run in a sandbox, so one package works across distributions and updates independently of the OS. The trade-off is larger size and that the app publisher, not the distribution, now has to ship fixes for the bundled libraries."

---

## The narrated answer (about 100 seconds)

| Beat                           | Say                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Delivery                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **1. One-sentence difference** | "Traditional `.deb` and `.rpm` packages rely on the system's shared libraries and are built for a specific distribution release. Snap and Flatpak bundle their own dependencies or runtime and run in a sandbox, so they work across distributions and update independently of the OS."                                                                                                                                                                                                                                     | Say "shared libraries" and "bundle" clearly. They are the two poles. |
| **2. Traditional**             | "With a deb or rpm, `apt` or `dnf` resolves dependencies from a distribution repository and installs files into the system as root. It's efficient, one copy of each library, security fixes are applied centrally by the distribution, and it's what you need for the base system. The downsides are that packages are tied to a release, versions on stable releases get old, and there's no isolation."                                                                                                                  | Fair tone, three pros then three cons.                               |
| **3. Snap and Flatpak**        | "A snap is a compressed read-only image containing the app and its libraries, managed by `snapd`. It's confined using AppArmor, seccomp and cgroups, updates automatically and atomically with rollback, and is published on channels. Flatpak is similar for desktop apps: the app plus a shared runtime, sandboxed with bubblewrap, with portals for access to files and devices, and distributed from remotes such as Flathub. Developers build once for all distributions, and users get newer versions and isolation." | Show you know specifics, but keep the pace steady.                   |
| **4. Trade-off**               | "The trade-off is that bundled libraries mean the publisher, not the distribution, must ship security fixes, and the packages are larger and sometimes slower to start. So distributions keep deb or rpm for the system itself and use Snap or Flatpak for applications, and on Ubuntu, for example, Firefox is delivered as a snap."                                                                                                                                                                                       | Balanced close. The Firefox example is concrete and current.         |

---

## Follow-up questions and answers

**Q. What is inside a `.deb`?**
An `ar` archive with control information (name, version, dependencies, maintainer scripts) and a data archive of the files. `dpkg -I` shows the control data, `dpkg -c` the contents.

**Q. What is the difference between `dpkg` and `apt`?**
`dpkg` installs, removes and queries individual package files and does not fetch dependencies. `apt` works with repositories: it downloads packages and resolves dependencies, then calls `dpkg` to install them.

**Q. What are maintainer scripts?**
Scripts in a package that run at install or removal (`preinst`, `postinst`, `prerm`, `postrm`), for example to create a user or start a service. RPM has the equivalent scriptlets.

**Q. What is a snap, technically?**
A SquashFS image holding an app, its libraries and metadata, mounted read-only under `/snap/<name>/<revision>` and confined by `snapd` using AppArmor, seccomp, cgroups and namespaces.

**Q. What are snap confinement levels?**
`strict` (sandboxed, access through interfaces), `classic` (no sandbox, needed by some developer tools, needs approval), `devmode` (violations logged but allowed, for development).

**Q. What are snap interfaces?**
Mediated grants of access to host resources (network, audio, camera, removable media). A snap declares plugs, the system provides slots, and some are connected automatically while others need `snap connect`.

**Q. How do snap updates work?**
`snapd` checks several times a day and installs new revisions automatically, atomically, with delta downloads. A failed update rolls back, and `snap revert` goes to the previous revision. Users can hold refreshes or change the schedule.

**Q. What are channels?**
Release streams for a snap, `track/risk`: for example `latest/stable`, `latest/edge`, `22/stable`. They let users follow a stability level or stay on a major version.

**Q. What is Ubuntu Core?**
Canonical's minimal, immutable OS for IoT and embedded devices, made entirely of snaps (kernel, OS and apps), with transactional updates and rollback.

**Q. What is the Flatpak runtime?**
A shared set of libraries, such as the Freedesktop, GNOME or KDE runtime, that many Flatpak apps build against. It reduces duplication compared with each app bundling everything.

**Q. How does Flatpak save disk space?**
OSTree stores content-addressed files, so identical files across runtimes, apps and versions are stored once.

**Q. What is a portal in Flatpak?**
A desktop service (XDG Desktop Portal) that mediates a sandboxed app's access to files, camera, screen and more, usually by asking the user when the app asks.

**Q. What is the main security concern with bundled packages?**
A vulnerability in a bundled library stays until the publisher rebuilds and republishes. With distribution packages, one library update fixes everyone.

**Q. What are the main criticisms of Snap?**
Slower first start of some large apps, a centralised store whose backend is proprietary, automatic updates, many loop mounts, and confinement that depends on AppArmor.

**Q. Why would a developer choose Snap or Flatpak?**
Build once for all distributions, ship new versions on their own schedule, control the exact dependencies, and get sandboxing.

**Q. Why does the base system stay as deb/rpm?**
The kernel, init system, libc and package manager must integrate directly with the system and cannot sit in a sandbox. They also benefit from central patching.

**Q. What is AppImage?**
A single executable file with the app bundled, no installation, usually no sandbox. Simple but without automatic updates or isolation by default.

---

## Traps to avoid

| Trap                                             | Say this instead                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| "Snap replaces apt."                             | "They coexist. apt remains the base. Snap is used for some apps and for Ubuntu Core."            |
| "Snap and Flatpak are the same."                 | "Same goals, different implementations: snapd and Snap Store vs bubblewrap, OSTree and Flathub." |
| Only praising the new formats                    | Give the security-ownership trade-off                                                            |
| Only criticising them (especially for Canonical) | Be fair. They solve real problems: portability, fresh versions, isolation                        |
| "Bundling means no security updates."            | "The publisher is responsible for them."                                                         |

## If you blank out

> "Deb and rpm share the system's libraries and are tied to a distribution. Snap and Flatpak bundle their dependencies and sandbox the app, so they run anywhere and update on their own."

## Delivery notes

- If the interviewer is from Canonical, be accurate and positive about Snap's goals, and still honest about trade-offs. Interviewers respect balanced technical judgement.
- Do not claim Snap hands-on experience unless you have it. If you have used `snap install`, say what you used.
