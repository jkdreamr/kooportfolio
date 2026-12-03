#!/usr/bin/env python3
# xblend.py <frames dir> <cut> [<cut> ...] : pass-through joins. On the 3 frames either side of a cut both takes show
# one object's surface covering the whole lens. Two things happen there, both because the object is on the glass:
# 1. it shades itself: the brighter of the two surfaces is brought down to the darker one's level over its 3 frames
#    (1/3, 2/3, all the way on the cut), so the two cut frames have the same mean luma;
# 2. the outgoing surface is blended toward the incoming one's first frame (15, 30, 45%) and the incoming away from the
#    outgoing one's last frame (45, 30, 15%): one material becoming the other over 6 frames.
# Only valid where both sides are full-frame surface (checked on the strips).
import sys
import numpy as np
from PIL import Image
d = sys.argv[1]
ld = lambda i: np.asarray(Image.open(f"{d}/f{i:06d}.png").convert("RGB")).astype(np.float32)
sv = lambda i, a: Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8)).save(f"{d}/f{i:06d}.png")
Y = lambda a: float((a @ np.array([0.299, 0.587, 0.114], np.float32)).mean())
for c in map(int, sys.argv[2:]):
    fr = {i: ld(i) for i in range(c - 3, c + 3)}
    la, lb = Y(fr[c - 1]), Y(fr[c]); tgt = min(la, lb)
    for k in range(3):
        w = (k + 1) / 3
        if la > tgt: fr[c - 3 + k] *= 1 - (1 - tgt / la) * w
        if lb > tgt: fr[c + 2 - k] *= 1 - (1 - tgt / lb) * w
    a, b = fr[c - 1].copy(), fr[c].copy()
    for k, w in enumerate((0.15, 0.30, 0.45)): sv(c - 3 + k, fr[c - 3 + k] * (1 - w) + b * w)
    for k, w in enumerate((0.45, 0.30, 0.15)): sv(c + k, fr[c + k] * (1 - w) + a * w)
    print(f"join {c}: luma {la:.0f} | {lb:.0f} -> {Y(ld(c - 1)):.0f} | {Y(ld(c)):.0f}")
