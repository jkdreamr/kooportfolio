#!/usr/bin/env python3
"""Composites the stanford delivery frames (279, 960x540) from the rendered passes (s12, s13, s11, s11n, s11u; all rendered with sub-frame motion blur). Run by ring_stanford.sh.
out 0-5      the site's train coach (a film-only clone in the s12 pass) leaves to the right; blurred in the render (32 sub-frames)
out 0-75     s12 (ground run at Hoover Tower, tilt up its face, over the roofs to the Oval, paper title standing up)
out 76-111   s12 over s13: the Quad push is seen through the key-green counter of the title's O until the O is past the lens
out 112-181  s13 (Main Quad push, Oval lamps lit, down to Memorial Church's door; the door fills the lens on 181, a beat)
out 182-278  s11n (the run, at night: the one lighting change of the sequence is on the cut, behind the door)
out 275-278  the lens goes under (surface line in 275-277) the pond: s11u (film-only underwater pass) below the surface line; 278 is all under
"""
import sys, os, numpy as np
from PIL import Image, ImageFilter
out = sys.argv[1]
# Size: comp_stanford.py <out> [W H] (default 960 540). Every pixel constant below is authored at 540 lines and scaled by K.
W_, H_ = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (960, 540); K = H_ / 540
D = "film/out/%s_" + "%dx%d" % (W_, H_) + "_30_mb/f%06d.png"
ONLY = [int(x) for x in os.environ["COMP_ONLY"].split(",")] if os.environ.get("COMP_ONLY") else None   # re-composite just these frames
A, B = 76, 178
SUB = 8   # sub-frames per output frame over a 180-degree shutter, as in the render (render_stanford.sh)
ld8 = lambda s, i: np.asarray(Image.open(D % (s, i)).convert("RGB")).astype(np.float32)
lin = lambda v: np.where(v <= 10.31, v / 3294.6, ((v / 255 + 0.055) / 1.055) ** 2.4)        # sRGB 0..255 -> linear 0..1
enc = lambda v: 255 * np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - 0.055)
ld = lambda s, i: lin(ld8(s, i))   # every pass is composited in linear light, like the sub-frame average
KG = lin(np.array([140, 228, 68], np.float32))   # the sheet in the O's counter as it renders (flat, unlit)
def grow(core, n):
    # Square dilation of the mask by the 540-line window n, scaled to the frame (separable, so 4K stays fast).
    if K == 1: return np.asarray(Image.fromarray((core * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))) > 0
    from scipy.ndimage import maximum_filter
    return maximum_filter(core, size=int(round((n - 1) * K)) + 1, mode="constant")
def key(top, under, i):
    # The counter of the O is a key-green sheet. With motion blur its edge is a mix of green and whatever crosses it, so
    # the green part a of each pixel is taken out and replaced by the same part of the Quad pass. Only next to the sheet
    # (within the blur's reach, which grows as the O nears the lens), so the lawn is never keyed.
    r, g, b = top[..., 0], top[..., 1], top[..., 2]
    a = np.clip((g - np.maximum(r, b)) / (KG[1] - KG[0]), 0, 1); core = a > 0.6
    if not core.any(): return top
    n = 5 if i < 90 else 15 if i < 100 else 41 if i < 103 else 101
    a = np.where(a > 0.97, 1, a * grow(core, n))[..., None]
    return np.clip(top - a * KG, 0, None) + under * a
import json, subprocess
yy, xx = np.mgrid[0:H_, 0:W_].astype(np.float32)
# Night: ONE switch. The Quad push ends with the church door covering the lens on out frame C (the beat at 181.4);
# the run is the night pass from C + 1 on. No bands, no ramp.
C = 181
# ENTRY (out 0-5): the coach is in the s12 pass itself and is blurred there (those frames are rendered with 32 sub-frames).
# EXIT (out 275-278): the lens goes under the pond. It is taken as a port 0.9 m tall: the part of it below the surface
# shows the underwater pass (s11u), the part above the night run (s11n, lens held just over the water). The line
# between them is the surface where it meets the glass: a few low waves that travel, and a pale meniscus. The line is
# averaged over the sub-frame times of the shutter, like the two passes.
RUNC = json.loads(subprocess.check_output(["node", "-e", "import('./film/shots/_stanford_steady.mjs').then(m => process.stdout.write(JSON.stringify([m.WATER, m.tables.s11.map(c => c.pos[1])])))"]).decode().split("\n")[-1])
MEN = lin(np.array([120, 170, 172], np.float32))
NL = 64   # the surface line is a 2D edge, so it can be sampled much finer than the passes: 64 times over the shutter, no copies
def under(f, i):
    j = i - B; Y = RUNC[1]; W = RUNC[0]; ks = []
    for s in range(NL):
        x = 2 * j + s / NL; n = min(int(x), len(Y) - 2); y = Y[n] + (Y[n + 1] - Y[n]) * (x - n); ks.append((W["y"] + W["up"] - y) / (W["up"] + W["down"]))
    if ks[-1] <= 0: return f
    w = ld("s11u", j)
    if ks[0] >= 1: return w
    x = xx[0]; a = 0; men = 0
    for s, k in enumerate(ks):
        ph = (i + s / NL / 2) * 1.9
        xs = x / K if K != 1 else x
        line = 540 * (1 - k) + 7 * np.sin(xs / 151 + ph) + 4 * np.sin(xs / 47 - 1.7 * ph) + 2 * np.sin(xs / 19 + 2.3 * ph)
        d = yy - line[None] * K if K != 1 else yy - line[None]   # d is in output pixels; the edge stays one output pixel soft, the meniscus scales
        a = a + np.clip(d + 0.5, 0, 1)[..., None] / NL; men = men + np.clip(1 - np.abs(d / K - 2) / 3, 0, 1)[..., None] * 0.55 / NL
    o = f * (1 - a) + w * a
    return o * (1 - men) + MEN * men
for i in (ONLY or range(279)):
    if i < A: f = ld("s12", i)
    elif i < 112: f = key(ld("s12", i), ld("s13", i - A), i)   # to the end of the pass: the O's counter carries the Quad until it is past the lens
    elif i <= C: f = ld("s13", i - A)
    else: f = ld("s11n", i - B)
    if i >= 265: f = under(f, i)
    Image.fromarray(np.clip(enc(f) + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(out, "%04d.png" % i))
