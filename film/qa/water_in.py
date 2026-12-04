#!/usr/bin/env python3
"""water_in.py <take dir> <out dir> <n>: copy the first n frames of the rowing take, with the waterline IN drawn over
frames 0-7. Stanford ends under its pond in RGB (11,56,64); a render from below the rowing surface comes out as one flat
fog colour, so below the surface line is a card in that colour with depth (lighter in a band under the line, darker
toward the bottom); above the line is the take (the lens rising through the surface beside the eight). The line is hard,
slightly wavy and travelling, and drops down the lens over 5 frames. Motion blur as in the harness: 8 sub-frames over a
0.5 shutter, averaged in linear light."""
import sys, numpy as np
from PIL import Image
UNDER, SUB, SHUTTER = (11, 56, 64), 8, 0.5
W, H = Image.open("%s/f000000.png" % sys.argv[1]).size; SC = W / 960  # drawn in 960x540 units (the 4K master: SC = 4)
LINE = [0.50, 0.62, 0.74, 0.86, 0.98, 1.10]   # surface line per frame (fraction of frame height from the top): mid-frame on frame 0, gone by frame 5
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)

def under(t, w):
    xs = (np.arange(W) + 0.5) / SC - 0.5
    line = w * H + SC * (5 * np.sin(xs / 70 + t * 0.9) + 3 * np.sin(xs / 23 - t * 1.4))
    d = (np.arange(H)[:, None] - line[None, :]) / H
    yy = np.arange(H)[:, None] / H
    k = 1.15 - 0.30 * yy + 0.55 * np.clip(1 - d / 0.35, 0, 1) ** 2 + 0.30 * max(0.0, 0.60 + min(w, 0.0))
    return np.clip(np.array(UNDER)[None, None, :] * k[:, :, None], 0, 255) / 255, (d >= 0)[:, :, None]

take, outd, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
for f in range(n):
    im = Image.open("%s/f%06d.png" % (take, f)).convert("RGB")
    if f < len(LINE) - 1:
        a = lin(np.asarray(im) / 255.0); acc = np.zeros_like(a)
        for s in range(SUB):
            u = SHUTTER * s / SUB; card, m = under(f + u, LINE[f] + (LINE[f + 1] - LINE[f]) * u)
            acc += np.where(m, lin(card), a)
        im = Image.fromarray((srgb(acc / SUB) * 255).round().clip(0, 255).astype(np.uint8), "RGB")
    im.convert("RGBA").save("%s/f%06d.png" % (outd, f))
print(n)
