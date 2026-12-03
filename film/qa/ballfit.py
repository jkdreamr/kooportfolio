#!/usr/bin/env python3
"""ballfit.py <png> [thr]: centre and diameter (px) of the dimpled golf ball in a 960x540 frame: the largest blob of
bright, low-saturation pixels, bounding box."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
a = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(int)
thr = int(sys.argv[2]) if len(sys.argv) > 2 else 120
m = (a.min(2) > thr) & (a.max(2) - a.min(2) < 40)
m = nd.binary_closing(m, iterations=6)
lab, n = nd.label(m)
if not n: print("none"); sys.exit()
k = 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))
ys, xs = np.where(lab == k)
print("cx %.1f cy %.1f w %d h %d" % ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, xs.max() - xs.min() + 1, ys.max() - ys.min() + 1))
