#!/usr/bin/env python3
"""master_check.py <master frames dir> <approved 960x540 frames dir> : the master against the approved cut, and the
usual scan on the master itself, one frame at a time (4K frames do not fit in memory together).
Per frame: mean abs difference of the master scaled to 960x540 against the approved frame (flagged over 4/255);
neighbour-frame mean abs diff against 3.5x the local median; exact duplicates; mean luma at the joins."""
import sys, glob
import numpy as np
from PIL import Image
m, lo = sys.argv[1], sys.argv[2]
ps = sorted(glob.glob(m + "/f*.png")); n = len(ps); print("frames", n, Image.open(ps[0]).size)
LW = np.array([0.299, 0.587, 0.114]); mad, luma, dif, prev = [0.0], [], [], None
for i, p in enumerate(ps):
    im = Image.open(p).convert("RGB"); a = np.asarray(im, dtype=np.int16)
    luma.append(float((a * LW).sum(axis=2).mean()))
    if prev is not None: mad.append(float(np.abs(a - prev).mean()))
    prev = a
    b = np.asarray(Image.open("%s/f%06d.png" % (lo, i)).convert("RGB"), dtype=np.float32)
    dif.append(float(np.abs(np.asarray(im.resize(b.shape[1::-1], Image.LANCZOS), dtype=np.float32) - b).mean()))
mad = np.array(mad)
print("against the approved cut, mean abs diff per frame: median %.2f, max %.2f" % (np.median(dif), max(dif)))
print("frames over 4/255:", [(i, round(d, 1)) for i, d in enumerate(dif) if d > 4])
JOINS = [83, 139, 195, 251, 307, 363, 391]
print("spikes (frame, diff, x local median; * = join):")
for i in range(1, n):
    w = np.concatenate([mad[max(1, i - 7):i], mad[i + 1:i + 8]]); md = np.median(w)
    if mad[i] > 3.5 * max(md, 0.05): print("  %d %.1f %.1fx%s" % (i, mad[i], mad[i] / max(md, 0.05), " *" if i in JOINS else ""))
print("duplicates:", [i for i in range(1, n) if mad[i] == 0])
print("luma at joins:", [(j, round(luma[j - 1]), round(luma[j])) for j in JOINS])
print("luma last 8:", [round(l) for l in luma[-8:]])
med = float(np.median(mad[1:])); run = 0
for i in range(1, n + 1):
    if i < n and mad[i] < 0.6 * med: run += 1; continue
    if run > 20: print("quiet stretch %d-%d (%d frames)" % (i - run, i - 1, run))
    run = 0
print("all diffs:", " ".join("%d:%.1f" % (i, d) for i, d in enumerate(dif)))
