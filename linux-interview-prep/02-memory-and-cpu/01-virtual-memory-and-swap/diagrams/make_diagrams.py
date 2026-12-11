"""Draws the Python-made diagrams for Lesson 2.1 (virtual memory and swap).
Run:  python3 make_diagrams.py     (needs matplotlib and numpy)
Writes: address-translation.png, access-time.png, where-the-300gb-lives.png
"""
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from matplotlib.ticker import FuncFormatter

BLUE, BLUE_E = "#e8f1ff", "#3b6fd4"
ORANGE, ORANGE_E = "#fff1dc", "#d98a1f"
GREEN, GREEN_E = "#e9f7ec", "#2f9e57"
PINK, PINK_E = "#fde8ef", "#c2315f"
GREY, GREY_E = "#f1f1f1", "#8a8a8a"


def box(ax, x, y, w, h, text, fc, ec, size=10.5, weight="normal", color="#1b1b1b", lw=1.6, ls="-", r=1.0):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                                fc=fc, ec=ec, lw=lw, linestyle=ls))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=size,
            fontweight=weight, color=color, linespacing=1.3)


def arrow(ax, x1, y1, x2, y2, color="#333333", ls="-", lw=1.6):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=14,
                                 lw=lw, color=color, linestyle=ls, shrinkA=0, shrinkB=0))


def translation():
    fig, ax = plt.subplots(figsize=(12, 7.4))
    ax.set_xlim(0, 120)
    ax.set_ylim(-7, 80)
    ax.axis("off")

    for x, t, sub in [(16.5, "Virtual pages", "what the program sees"),
                      (61, "Page table", "the kernel's map for this process"),
                      (104.5, "Physical storage", "where the data really is")]:
        ax.text(x, 76.5, t, ha="center", fontsize=13.5, fontweight="bold")
        ax.text(x, 73.2, sub, ha="center", fontsize=10, color="#555555")

    centers = [61.5, 52, 42.5, 25, 15.5, 6]
    rows = [
        ("page 0   program code", "present = 1     frame 7", GREEN, GREEN_E),
        ("page 1   heap", "present = 1     frame 2", GREEN, GREEN_E),
        ("page 2   stack", "present = 1     frame 5", GREEN, GREEN_E),
        ("page 3   heap", "present = 0     swap slot 41", PINK, PINK_E),
        ("page 4   heap", "present = 0     swap slot 12", PINK, PINK_E),
        ("page 5   heap, untouched", "present = 0     nothing allocated yet", GREY, GREY_E),
    ]
    for c, (left, mid, fc, ec) in zip(centers, rows):
        box(ax, 3, c - 3.5, 27, 7, left, BLUE, BLUE_E, size=10.5)
        box(ax, 42, c - 3.5, 38, 7, mid, fc, ec, size=10.5)
        arrow(ax, 30, c, 42, c)

    # RAM band
    ax.add_patch(FancyBboxPatch((90, 38), 29, 32, boxstyle="round,pad=0,rounding_size=1.5",
                                fc="#f6fbf7", ec=GREEN_E, lw=1.4, linestyle=(0, (5, 3))))
    ax.text(91.8, 67.4, "RAM (physical frames)", fontsize=10.5, fontweight="bold", color="#1f6b3b", va="center")
    for c, t in zip(centers[:3], ["frame 7", "frame 2", "frame 5"]):
        box(ax, 94, c - 3.5, 21, 7, t, GREEN, GREEN_E)
        arrow(ax, 80, c, 94, c, color="#1f6b3b")

    # Swap band
    ax.add_patch(FancyBboxPatch((90, 11.5), 29, 22.5, boxstyle="round,pad=0,rounding_size=1.5",
                                fc="#fffaf0", ec=ORANGE_E, lw=1.4, linestyle=(0, (5, 3))))
    ax.text(91.8, 31.7, "Swap area on disk", fontsize=10.5, fontweight="bold", color="#a8630a", va="center")
    for c, t in zip(centers[3:5], ["swap slot 41", "swap slot 12"]):
        box(ax, 94, c - 3.5, 21, 7, t, ORANGE, ORANGE_E)
        arrow(ax, 80, c, 94, c, color="#a8630a")

    # Never touched
    box(ax, 94, centers[5] - 3.5, 21, 7, "no frame, no slot", GREY, GREY_E, ls=(0, (4, 3)))
    arrow(ax, 80, centers[5], 94, centers[5], color="#8a8a8a", ls=(0, (4, 3)))

    ax.text(60, -3.8,
            "Touching page 3 or page 4 causes a page fault. The kernel reads the page back from swap into a free frame,\n"
            "updates the page table (present = 1), and the program carries on, unaware anything happened.",
            ha="center", va="center", fontsize=10.5, color="#333333", linespacing=1.5)
    plt.savefig("address-translation.png", dpi=170, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def access_time():
    miss = np.logspace(-5, -1, 300)          # fraction of accesses that go to disk
    ram, nvme, hdd = 100, 100_000, 10_000_000  # nanoseconds, rounded illustrative figures
    s_n = (1 - miss) + miss * nvme / ram
    s_h = (1 - miss) + miss * hdd / ram

    fig, ax = plt.subplots(figsize=(9.8, 6.6))
    ax.loglog(miss * 100, s_n, lw=3, color="#2f9e57", label="swap on an NVMe SSD (about 100 µs per fault)")
    ax.loglog(miss * 100, s_h, lw=3, color="#c2315f", label="swap on a spinning disk (about 10 ms per fault)")
    # (x, y, label, offset in points, colour)
    pts = [(0.1, 1.999, "2x", (10, -17), "#1f6b3b"),
           (1.0, 10.99, "11x", (10, -17), "#1f6b3b"),
           (0.1, 100.999, "101x", (-14, 14), "#8f1f45"),
           (1.0, 1000.99, "1001x", (-14, 14), "#8f1f45")]
    for x, y, t, off, col in pts:
        ax.plot([x], [y], "o", color=col, ms=9, zorder=5)
        ax.annotate(t, (x, y), xytext=off, textcoords="offset points", fontsize=12.5,
                    color=col, fontweight="bold", ha="center")
    ax.axhline(1, color="#888888", lw=1, ls="--")
    ax.text(0.00115, 1.12, "all data in RAM = 1x", fontsize=9.5, color="#555555")
    ax.set_xlabel("Share of memory accesses that need a disk read", fontsize=11.5)
    ax.set_ylabel("Average access time compared with all-RAM", fontsize=11.5)
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}%"))
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}x"))
    ax.set_xlim(0.001, 10)
    ax.set_ylim(0.8, 12000)
    ax.grid(True, which="major", alpha=0.35)
    ax.set_title("Why swap is a safety net, not extra RAM", fontsize=14, fontweight="bold", pad=24)
    ax.text(0.5, 1.02, "Dots mark 0.1% and 1% of accesses going to disk, with the slowdown at each",
            transform=ax.transAxes, ha="center", fontsize=10.5, color="#444444")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.15), fontsize=10.5, frameon=False)
    ax.text(0.5, -0.31, "Assumes RAM access of 100 ns. Figures are rounded to show the order of magnitude, not a benchmark.",
            transform=ax.transAxes, ha="center", fontsize=9, color="#666666")
    plt.savefig("access-time.png", dpi=170, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def where_lives():
    fig, ax = plt.subplots(figsize=(11.5, 4.2))
    ax.set_xlim(-6, 312)
    ax.set_ylim(-14, 22)
    ax.axis("off")
    segs = [(0, 240, "In RAM (resident)\nabout 240 GB", GREEN, GREEN_E),
            (240, 50, "In swap\nabout 50 GB", ORANGE, ORANGE_E),
            (290, 10, "", GREY, GREY_E)]
    for x, w, t, fc, ec in segs:
        ax.add_patch(FancyBboxPatch((x, 0), w, 8, boxstyle="square,pad=0", fc=fc, ec=ec, lw=2))
        if t:
            ax.text(x + w / 2, 4, t, ha="center", va="center", fontsize=11.5, fontweight="bold", linespacing=1.3)
    ax.annotate("never touched,\nabout 10 GB", (295, 8), xytext=(288, 14.2), fontsize=10, ha="center",
                color="#555555", arrowprops=dict(arrowstyle="-|>", color="#777777"))
    # VSZ dimension line
    ax.annotate("", (0, -3), (300, -3), arrowprops=dict(arrowstyle="<->", color="#3b6fd4", lw=1.8))
    ax.text(150, -6, "VSZ (virtual size) = 300 GB: everything the program has asked for", ha="center",
            fontsize=11, color="#3b6fd4", fontweight="bold")
    ax.annotate("", (0, -9.5), (240, -9.5), arrowprops=dict(arrowstyle="<->", color="#2f9e57", lw=1.8))
    ax.text(120, -12.5, "RSS (resident set size) is about 240 GB: the part sitting in RAM right now", ha="center",
            fontsize=11, color="#1f6b3b", fontweight="bold")
    ax.text(150, 20.5, "Illustration: a 300 GB program on a 256 GB machine, with about 16 GB used by the kernel and other programs",
            ha="center", fontsize=10.5, color="#444444")
    plt.savefig("where-the-300gb-lives.png", dpi=170, bbox_inches="tight", facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    translation()
    access_time()
    where_lives()
    print("wrote 3 PNG files")
