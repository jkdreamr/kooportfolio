#!/usr/bin/env python3
"""jumps.py FILE.mp4 [K=3.5] [WIN=15]: per-frame mean abs luma diff to the previous frame (480x270); lists frames whose
diff exceeds K x the median of the +-WIN neighbouring diffs, and runs of identical frames (diff < 0.02)."""
import sys, subprocess, numpy as np
f = sys.argv[1]; K = float(sys.argv[2]) if len(sys.argv) > 2 else 3.5; W = int(sys.argv[3]) if len(sys.argv) > 3 else 15
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-vf", "scale=480:270", "-pix_fmt", "gray", "-f", "rawvideo", "-"], capture_output=True).stdout
a = np.frombuffer(raw, np.uint8).reshape(-1, 270, 480).astype(np.float32)
d = np.abs(a[1:] - a[:-1]).mean((1, 2)); n = len(a)
print(f"{f}: {n} frames")
for i, v in enumerate(d):
    loc = np.concatenate([d[max(0, i - W):i], d[i + 1:i + 1 + W]]); m = float(np.median(loc))
    if v > K * max(m, 0.05): print(f"  frame {i + 1}: diff {v:.2f} = {v / max(m, 1e-6):.1f}x local median {m:.2f}")
s = None
for i, v in enumerate(list(d) + [9]):
    if v < 0.02 and s is None: s = i
    elif v >= 0.02 and s is not None:
        if i - s >= 2: print(f"  static run: frames {s}-{i} ({i - s + 1} frames)")
        s = None
