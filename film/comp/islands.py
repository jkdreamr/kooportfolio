#!/usr/bin/env python3
"""Three islands in one picture, as reveal's e1 does it: the engine draws one island per world, so Stanford and Korea
are separate passes of the same camera (shifted), each filmed again with its island hidden (sky only); where the two
differ is the island, and that is laid over the Home pass.
usage: islands.py DIR OUT   (DIR holds home, stanford, stanford_m, korea, korea_m)"""
import sys, os, numpy as np
from PIL import Image
d, o = sys.argv[1], sys.argv[2]; os.makedirs(o, exist_ok=True)
ld = lambda k, f: np.asarray(Image.open(f"{d}/{k}/{f}").convert("RGB"), np.float32) / 255
for f in sorted(x for x in os.listdir(f"{d}/home") if x.endswith(".png")):
    out = ld("home", f)
    for w in ("stanford", "korea"):
        a, m = ld(w, f), ld(w + "_m", f)
        k = np.clip((np.abs(a - m).max(2, keepdims=True) - 0.012) / 0.03, 0, 1)
        out = out * (1 - k) + a * k
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(f"{o}/{f}")
