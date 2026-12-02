#!/usr/bin/env python3
"""The real rip as a reusable layer. From the black (k0) and white (k1) takes of rip.mjs:
  matte = 1 - (k1 - k0) (paper coverage, 8-bit grey), paper = k0 (the paper already multiplied by the matte).
usage: rip_layer.py K0DIR K1DIR OUTDIR [N] (N: pad with empty frames up to N, for takes cut after the paper is gone)  -> OUTDIR/rgba/f%06d.png (straight alpha), OUTDIR/matte/f%06d.png, and
OUTDIR/premult/f%06d.png (k0 as filmed). Comp: out = premult + (1 - matte) * plate, or the RGBA over the plate."""
import sys, os, numpy as np
from PIL import Image
k0d, k1d, od = sys.argv[1:4]
for s in ("rgba", "matte", "premult"): os.makedirs(f"{od}/{s}", exist_ok=True)
ld = lambda d, n: np.asarray(Image.open(f"{d}/{n}").convert("RGB"), np.float32) / 255
for n in sorted(f for f in os.listdir(k0d) if f.endswith(".png")):
    b, w = ld(k0d, n), ld(k1d, n)
    a = 1 - np.clip((w - b).mean(2, keepdims=True), 0, 1)
    rgb = np.where(a > 1e-4, b / np.maximum(a, 1e-4), 0)
    u8 = lambda x: (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(np.concatenate([u8(rgb), u8(a)], 2), "RGBA").save(f"{od}/rgba/{n}")
    Image.fromarray(u8(a)[..., 0], "L").save(f"{od}/matte/{n}")
    Image.fromarray(u8(b)).save(f"{od}/premult/{n}")
if len(sys.argv) > 4:
    n0 = len([f for f in os.listdir(f"{od}/rgba") if f.endswith(".png")]); h, w_ = a.shape[:2]
    for i in range(n0, int(sys.argv[4])):
        Image.new("RGBA", (w_, h), (0, 0, 0, 0)).save(f"{od}/rgba/f{i:06d}.png")
        Image.new("L", (w_, h), 0).save(f"{od}/matte/f{i:06d}.png")
        Image.new("RGB", (w_, h), (0, 0, 0)).save(f"{od}/premult/f{i:06d}.png")
