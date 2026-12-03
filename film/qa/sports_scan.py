#!/usr/bin/env python3
"""Scan the assembled sports frames: neighbouring-frame mean abs diff against 3.5x the local median, mean luma at the
joins, exact duplicate frames, and the gutter mask of the split-screen opener (must not change between slam frames).
usage: sports_scan.py <frames dir>"""
import sys, glob
import numpy as np
from PIL import Image
d = sys.argv[1]
fr = [np.asarray(Image.open(p).convert("RGB"), dtype=np.int16) for p in sorted(glob.glob(d + "/f*.png"))]
n = len(fr); print("frames", n)
mad = np.array([0.0] + [np.abs(fr[i] - fr[i - 1]).mean() for i in range(1, n)])
luma = [float((f * [0.299, 0.587, 0.114]).sum(axis=2).mean()) for f in fr]
JOINS = [111, 139, 195, 251, 307, 335]; SLAMS = [28, 42, 56, 84]
print("spikes (frame, diff, x local median; * = join or slam frame):")
for i in range(1, n):
    w = np.concatenate([mad[max(1, i - 7):i], mad[i + 1:i + 8]]); m = np.median(w)
    if mad[i] > 3.5 * max(m, 0.05): print("  %d %.1f %.1fx%s" % (i, mad[i], mad[i] / max(m, 0.05), " *" if i in JOINS + SLAMS else ""))
print("duplicates:", [i for i in range(1, n) if mad[i] == 0])
print("luma at joins:", [(j, round(luma[j - 1]), round(luma[j])) for j in JOINS])
print("luma last 8:", [round(l) for l in luma[-8:]])
PAPER = np.array([244, 241, 234])
bad = []
for i in range(SLAMS[0] + 1, SLAMS[-1]):
    if i in SLAMS: continue
    mask = (np.abs(fr[i - 1] - PAPER).max(axis=2) == 0)   # gutter pixels of the previous frame
    # restrict to gutter lines (full paper rows/columns segments): pixels that are paper in the frame after the last slam
    ref = (np.abs(fr[max(s for s in SLAMS if s < i)] - PAPER).max(axis=2) == 0)
    k = int((np.abs(fr[i] - fr[i - 1]).max(axis=2)[ref] != 0).sum())
    if k: bad.append((i, k))
print("gutter mask changes off slam frames:", bad)
