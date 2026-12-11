"""Draws latency-strip.png: an ILLUSTRATIVE picture (synthetic numbers, not a benchmark)
of timer wake-up latency on a standard kernel versus a real-time kernel.
Run:  python3 make_latency.py   (needs matplotlib and numpy)
"""
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

rng = np.random.default_rng(7)
n = 600
std = rng.lognormal(mean=np.log(14), sigma=0.35, size=n)          # fast on average
spikes = rng.choice(n, size=9, replace=False)
std[spikes] = rng.uniform(300, 2200, size=9)                       # rare long stalls
rt = rng.lognormal(mean=np.log(22), sigma=0.18, size=n)           # a little slower on average
rt = np.minimum(rt, 55)                                           # but strictly bounded

fig, axes = plt.subplots(1, 2, figsize=(12.5, 5.4), sharey=True)
for ax, data, title, col in [
    (axes[0], std, "Standard kernel: tuned for throughput", "#c2315f"),
    (axes[1], rt, "Real-time kernel: tuned for a bounded worst case", "#2f9e57"),
]:
    ax.scatter(np.arange(n), data, s=9, color=col, alpha=0.75)
    ax.axhline(100, color="#333333", ls="--", lw=1.5)
    ax.text(n * 0.02, 118, "deadline: 100 µs", fontsize=10, color="#333333")
    ax.axhline(np.mean(data), color=col, lw=1.2, alpha=0.9)
    ax.set_yscale("log")
    ax.set_ylim(5, 5000)
    ax.set_xlabel(f"Successive timer wake-ups\naverage {np.mean(data):.0f} µs (line)    worst case {data.max():.0f} µs", fontsize=11, color=col)
    ax.set_title(title, fontsize=12.5, fontweight="bold")
    ax.grid(True, which="major", alpha=0.3)
axes[0].set_ylabel("Wake-up latency (µs, log scale)", fontsize=11)
fig.text(0.5, -0.01, "Illustration with synthetic numbers to show the shape. Not a measurement. Missing the deadline even once is a failure in a real-time system.",
         ha="center", fontsize=9.5, color="#555555")
plt.tight_layout()
plt.savefig("latency-strip.png", dpi=170, bbox_inches="tight", facecolor="white")
print("wrote latency-strip.png")
