"""Draws the Python-made diagrams for Lesson 2.2 (page replacement and LRU).
Run:  python3 make_diagrams.py     (needs matplotlib)
Writes: clock-algorithm.png, fifo-lru-opt.png
"""
import math
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyArrowPatch

BLUE_E = "#3b6fd4"
ORANGE, ORANGE_E = "#fff1dc", "#d98a1f"
BLUE = "#e8f1ff"


def clock_panel(ax, cx, cy, pages, bits, hand, title, note, new_page=None):
    R = 4.8
    angles = [90, 210, 330]
    pos = []
    for i in range(3):
        x = cx + R * math.cos(math.radians(angles[i]))
        y = cy + R * math.sin(math.radians(angles[i]))
        pos.append((x, y))
    # ring
    ax.add_patch(Circle((cx, cy), R, fill=False, ec="#cfcfcf", lw=2, ls=(0, (4, 3))))
    for i, ((x, y), p, b) in enumerate(zip(pos, pages, bits)):
        fresh = new_page is not None and p == new_page
        fc = ORANGE if b == 1 else BLUE
        ec = ORANGE_E if b == 1 else BLUE_E
        ax.add_patch(Circle((x, y), 2.15, fc=fc, ec=ec, lw=2.6 if fresh else 2))
        ax.text(x, y + 0.6, f"page {p}", ha="center", va="center", fontsize=11.5, fontweight="bold")
        ax.text(x, y - 0.7, f"ref bit = {b}", ha="center", va="center", fontsize=9.5)
        lx = cx + (R + 3.3) * math.cos(math.radians(angles[i]))
        ly = cy + (R + 3.3) * math.sin(math.radians(angles[i]))
        if i == 0:
            ly = cy + R + 3.2
        ax.text(lx, ly, f"frame {i}", ha="center", va="center", fontsize=9.5, color="#666666")
    # hand
    hx, hy = pos[hand]
    ax.add_patch(FancyArrowPatch((cx, cy), (cx + (hx - cx) * 0.52, cy + (hy - cy) * 0.52),
                                 arrowstyle="-|>", mutation_scale=22, lw=3.4, color="#c2315f",
                                 shrinkA=0, shrinkB=0))
    ax.add_patch(Circle((cx, cy), 0.45, fc="#c2315f", ec="#c2315f"))
    ax.text(cx, cy - 1.4, "hand", ha="center", fontsize=10, color="#c2315f", fontweight="bold")
    ax.text(cx, cy + R + 6.9, title, ha="center", va="center", fontsize=12.5, fontweight="bold")
    ax.text(cx, cy - R - 3.7, note, ha="center", va="center", fontsize=10.2, color="#333333", linespacing=1.45)


def clock():
    fig, ax = plt.subplots(figsize=(15, 6.6))
    ax.set_xlim(0, 51)
    ax.set_ylim(-3.5, 21)
    ax.set_aspect("equal")
    ax.axis("off")
    clock_panel(ax, 8.5, 9.5, [1, 2, 3], [1, 1, 1], 0,
                "1.  Memory is full, page 4 arrives",
                "The hand points at frame 0.\nIts ref bit is 1: page 1 was used\nsince the last look, so it is spared.")
    clock_panel(ax, 25.5, 9.5, [1, 2, 3], [0, 0, 0], 0,
                "2.  The hand sweeps the ring",
                "Every ref bit it passes is reset to 0\n(a second chance). After one full turn\nthe hand is back at frame 0, now with 0.")
    clock_panel(ax, 42.5, 9.5, [4, 2, 3], [1, 0, 0], 1,
                "3.  Evict page 1, load page 4",
                "Page 4 enters with ref bit 1.\nThe hand moves on to frame 1,\nready for the next eviction.", new_page=4)
    for x in (16.2, 33.2):
        ax.add_patch(FancyArrowPatch((x, 9.5), (x + 1.6, 9.5), arrowstyle="-|>", mutation_scale=20, lw=2.2, color="#555555"))
    plt.savefig("clock-algorithm.png", dpi=170, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def fifo_lru_opt():
    names = ["FIFO\n(oldest arrival\nleaves first)", "LRU\n(longest idle\nleaves first)", "OPT\n(needs to know\nthe future)"]
    faults = [15, 12, 9]
    colors = ["#e07a8f", "#4f86d9", "#5fb67d"]
    fig, ax = plt.subplots(figsize=(8.6, 6.4))
    fig.subplots_adjust(bottom=0.27)
    bars = ax.bar(names, faults, color=colors, width=0.58, edgecolor="#333333", linewidth=1.3)
    for b, f in zip(bars, faults):
        ax.text(b.get_x() + b.get_width() / 2, f + 0.35, str(f), ha="center", fontsize=15, fontweight="bold")
    ax.set_ylim(0, 19)
    ax.set_ylabel("Page faults (lower is better)", fontsize=11.5)
    ax.set_title("Same 20 memory references, 3 frames of RAM", fontsize=13.5, fontweight="bold", pad=12)
    ax.spines[["top", "right"]].set_visible(False)
    ax.grid(axis="y", alpha=0.3)
    ax.set_axisbelow(True)
    fig.text(0.5, 0.02, "Reference string: 7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1 (the classic textbook example).\n"
             "OPT is a yardstick only: no real system can know which page will be needed next.",
             ha="center", fontsize=9.5, color="#555555", linespacing=1.5)
    plt.savefig("fifo-lru-opt.png", dpi=170, bbox_inches="tight", facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    clock()
    fifo_lru_opt()
    print("wrote 2 PNG files")
