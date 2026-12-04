#!/usr/bin/env python3
"""Compare a 4K ksig frame directory with the approved 960x540 frames.
usage: ksig-compare.py <4k frame dir> <approved 960x540 frame dir>
Each 4K frame is area-averaged down to 960x540 and compared with the approved frame; prints mean abs difference
(of 255) per frame, lists frames over 4, then the usual scan on the 4K frames at 960x540: mean luma, luma steps
over 10, mean abs difference to the previous frame, flat frames."""
import sys
import numpy as np
from PIL import Image
hi, lo = sys.argv[1], sys.argv[2]
W = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
diffs, luma, prev, mad, flat = [], [], None, [], []
for k in range(223):
    a = np.asarray(Image.open(f"{hi}/f{k:06d}.png").convert("RGB").resize((960, 540), Image.BOX)).astype(np.float32)
    b = np.asarray(Image.open(f"{lo}/f{k:06d}.png").convert("RGB")).astype(np.float32)
    diffs.append(float(np.abs(a - b).mean()))
    l = a @ W
    luma.append(float(l.mean()))
    if l.std() < 3: flat.append(k)
    if prev is not None: mad.append((k, float(np.abs(l - prev).mean())))
    prev = l
print("mean abs difference to approved, per frame:", " ".join(f"{k}:{d:.2f}" for k, d in enumerate(diffs)))
print("frames over 4/255:", [k for k, d in enumerate(diffs) if d > 4])
print("largest:", sorted(((round(d, 2), k) for k, d in enumerate(diffs)), reverse=True)[:10])
print("luma steps over 10:", [(k, round(luma[k - 1]), round(luma[k])) for k in range(1, 223) if abs(luma[k] - luma[k - 1]) > 10])
print("lowest frame-to-frame difference:", sorted((round(v, 3), k) for k, v in mad)[:8])
print("highest frame-to-frame difference:", sorted(((round(v, 1), k) for k, v in mad), reverse=True)[:6])
print("flat frames (luma std under 3):", flat, " min luma:", round(min(luma), 1))
