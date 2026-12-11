"""Draws layers.png: the user space / system call / kernel / hardware picture.
Run:  python3 make_layers.py     (needs matplotlib)
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

fig, ax = plt.subplots(figsize=(10, 9.2))
ax.set_xlim(0, 100)
ax.set_ylim(0, 92)
ax.axis("off")

BLUE, BLUE_E = "#e8f1ff", "#3b6fd4"
ORANGE, ORANGE_E = "#fff1dc", "#d98a1f"
GREEN, GREEN_E = "#e9f7ec", "#2f9e57"
PINK, PINK_E = "#fde8ef", "#c2315f"
BAND_U, BAND_K = "#f4f8ff", "#fffaf0"


def box(x, y, w, h, text, fc, ec, size=11, weight="normal", color="#1b1b1b", lw=1.6, round_=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={round_}",
                                fc=fc, ec=ec, lw=lw))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=size,
            fontweight=weight, color=color, linespacing=1.35)


def arrow(x1, y1, x2, y2, label=None, lx=None, ly=None, style="-|>", ls="-", color="#333333", ha="left"):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style, mutation_scale=16,
                                 lw=1.6, color=color, linestyle=ls, shrinkA=0, shrinkB=0))
    if label:
        ax.text(lx if lx is not None else (x1 + x2) / 2, ly if ly is not None else (y1 + y2) / 2,
                label, fontsize=9.5, color=color, ha=ha, va="center", style="italic")


# You
box(34, 85, 32, 6, "You, at the keyboard", "#efe9ff", "#7a5cd6", size=12, weight="bold", round_=3)
arrow(50, 85, 50, 80.2)

# USER SPACE band
ax.add_patch(FancyBboxPatch((2, 53), 96, 27, boxstyle="round,pad=0,rounding_size=1.5",
                            fc=BAND_U, ec=BLUE_E, lw=1.4, linestyle=(0, (5, 3))))
ax.text(4, 77.4, "USER SPACE", fontsize=12.5, fontweight="bold", color=BLUE_E, va="center")
ax.text(21.5, 77.4, "restricted CPU mode (ring 3). Programs here cannot touch hardware directly.",
        fontsize=10, color="#40506e", va="center")

box(5, 57, 25, 15.5, "Terminal window\n\ndisplays text,\nsends keystrokes", BLUE, BLUE_E, size=10.5)
box(38, 57, 25, 15.5, "Shell\n(bash, zsh)\nreads, expands,\nstarts programs", BLUE, BLUE_E, size=10.5)
box(71, 57, 25, 15.5, "Programs\n\nls, cat, python,\nnginx", BLUE, BLUE_E, size=10.5)
arrow(30, 64.7, 38, 64.7, "keystrokes", 34, 67.6, ha="center")
arrow(63, 64.7, 71, 64.7, "fork + exec", 67, 67.6, ha="center")

# SYSTEM CALL door
box(10, 40, 80, 9.5,
    "SYSTEM CALL INTERFACE: the only door into the kernel\n"
    "openat   read   write   clone   execve   mmap   socket   kill   ...",
    PINK, PINK_E, size=11, weight="bold", color="#5c0f2a", lw=2)
arrow(83.5, 57, 83.5, 49.7)
arrow(50.5, 57, 50.5, 49.7)
ax.text(52.2, 51.2, "the shell is just another caller", fontsize=9.5, color="#333333", ha="left", va="center", style="italic")
ax.text(85, 51.2, "programs ask", fontsize=9.5, color="#333333", ha="left", va="center", style="italic")

# KERNEL band
ax.add_patch(FancyBboxPatch((2, 12), 96, 25, boxstyle="round,pad=0,rounding_size=1.5",
                            fc=BAND_K, ec=ORANGE_E, lw=1.4, linestyle=(0, (5, 3))))
arrow(50, 40, 50, 37.2)
ax.text(4, 34.4, "KERNEL SPACE", fontsize=12.5, fontweight="bold", color="#a8630a", va="center")
ax.text(25, 34.4, "privileged CPU mode (ring 0). Full access to every instruction and all memory.",
        fontsize=10, color="#6b4a14", va="center")
labels = ["Scheduler\n\nwho gets the\nCPU next", "Memory\nmanager\n\nvirtual memory,\npaging",
          "Filesystems\n(VFS)\n\nfiles and\ndirectories", "Network\nstack\n\nTCP/IP,\nsockets",
          "Device\ndrivers\n\ndisk, keyboard,\nGPU, NIC"]
w, gap, x0 = 16.4, 1.7, 4.8
for i, t in enumerate(labels):
    box(x0 + i * (w + gap), 15, w, 16.5, t, ORANGE, ORANGE_E, size=10)

# Hardware
arrow(50, 12, 50, 8.4)
box(20, 1.5, 60, 6.5, "Hardware: CPU, RAM, disks, network cards", GREEN, GREEN_E, size=11.5, weight="bold")

plt.savefig("layers.png", dpi=170, bbox_inches="tight", facecolor="white")
print("wrote layers.png")
