#!/usr/bin/env python3
"""Lay a plate where the site's 3D canvas sits behind its real paper.
rip.mjs is filmed twice with the world replaced by flat black (k0) and flat white (k1); the paper is identical in
both, so coverage = 1 - (k1 - k0) and k0 is the paper already multiplied by it. Nothing is drawn or added here.
usage: rip.py K0DIR K1DIR PLATEDIR OUTDIR N [--reverse] [--start S] [--plate0 P]
  frame i of the output = paper frame (i - S) (or its mirror in time with --reverse) over plate frame P + i.
  Outside the paper take: before it the locked page (paper frame 0), after it the plain plate."""
import sys, os, numpy as np
from PIL import Image
a = sys.argv[1:]; k0d, k1d, pd, od, N = a[0], a[1], a[2], a[3], int(a[4])
rev = "--reverse" in a
opt = lambda k, d: int(a[a.index(k) + 1]) if k in a else d
S, P0 = opt("--start", 0), opt("--plate0", 0)
os.makedirs(od, exist_ok=True)
L = len([f for f in os.listdir(k0d) if f.endswith(".png")])
ld = lambda d, i: np.asarray(Image.open(f"{d}/f{i:06d}.png").convert("RGB"), np.float32) / 255
np_ = len([f for f in os.listdir(pd) if f.endswith(".png")])
for i in range(N):
    j = (N - 1 - i - S) if rev else (i - S)   # paper frame; reversed takes end on paper frame 0 held for S frames
    j = max(0, j)
    plate = ld(pd, min(np_ - 1, P0 + i))
    if j >= L: out = plate
    else:
        b, w = ld(k0d, j), ld(k1d, j)
        cov = 1 - np.clip((w - b).mean(2, keepdims=True), 0, 1)
        out = b + (1 - cov) * plate
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{od}/f{i:06d}.png")
