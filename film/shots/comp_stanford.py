#!/usr/bin/env python3
"""Composites the stanford delivery frames (279, 960x540) from the rendered passes (s12, s12nc, s13, s11, s11n, s11u). Run by ring_stanford.sh.
out 0-5      the site's train coach (a film-only clone in the s12 pass) leaves to the right; motion-blurred along x here
out 0-75     s12 (ground run at Hoover Tower, tilt up its face, over the roofs to the Oval, paper title standing up)
out 76-108   s12 over s13: the Quad push is seen through the key-green counter of the title's O; from 109 it fills the frame
out 112-177  s13 (Main Quad push toward Memorial Church)
out 178-189  s13 over s11: the run is seen in the key-green disc growing out of the church emblem
out 190-278  s11 (run), night (s11n) switching on in eight slanted bands, one per sixteenth, out 223-248
out 275-278  the lens goes under (surface line in 275-277) the pond: s11u (film-only underwater pass) below the surface line; 278 is all under
"""
import sys, os, numpy as np
from PIL import Image
out = sys.argv[1]; D = "film/out/%s_960x540_30/f%06d.png"
A, B = 76, 178
ld = lambda s, i: np.asarray(Image.open(D % (s, i)).convert("RGB")).astype(np.float32)
def key(top, under):
    r, g, b = top[..., 0], top[..., 1], top[..., 2]
    a = np.clip((g - np.maximum(r, b) - 40) / 30, 0, 1)[..., None]
    return top * (1 - a) + under * a
# The emblem disc is matted from its geometry (the engine's outline pass draws the church's edges over the key colour):
# pixel ray against the disc's plane z = ZD, inside radius r of (20, 4.7). CAM = [pos, target] per 60 fps table frame of s13.
import json, subprocess
CAM = json.loads(subprocess.check_output(["node", "-e", "import('./film/shots/_stanford_steady.mjs').then(m => process.stdout.write(JSON.stringify(m.tables.quad.map(c => [c.pos, c.target]))))"]).decode().split("\n")[-1])
def disc(top, under, f):
    k = (f - 204) / 22
    if k <= 0: return top
    r = 0.05 + 16 * k ** 2.4; p, t = np.array(CAM[f][0]), np.array(CAM[f][1]); fw = (t - p) / np.linalg.norm(t - p)
    rt = np.cross(fw, [0, 1, 0]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw); th = np.tan(np.radians(35))
    d = fw[None, None] + ((xx + 0.5) / 480 - 1)[..., None] * th * 16 / 9 * rt + (1 - (yy + 0.5) / 270)[..., None] * th * up
    s = (57.7 - p[2]) / d[..., 2]; h = p[None, None] + d * s[..., None]; rho = np.hypot(h[..., 0] - 20, h[..., 1] - 4.7)
    px = s * th / 270   # metres per pixel at the plane, for a 1.5 px soft edge
    a = np.clip((r - rho) / (1.5 * px) + 0.5, 0, 1)[..., None]
    return top * (1 - a) + under * a
yy, xx = np.mgrid[0:540, 0:960].astype(np.float32)
SIX = 27.905 / 8   # one sixteenth in 30 fps frames; the sequence starts on a bar line
STEPS = [round(k * SIX) for k in range(64, 72)]   # out frames 223..248: eight sixteenths = two beats
band = np.clip(((xx + 0.5 * yy) / (960 + 0.5 * 540) * 8).astype(int), 0, 7)   # eight slanted bands, left to right
def run(j, i):
    # Night arrives in steps: on each sixteenth one more band switches from the day pass to the night pass in one frame.
    n = sum(i >= s for s in STEPS)
    if n == 0: return ld("s11", j)
    if n == 8: return ld("s11n", j)
    a = (band < n)[..., None]
    return np.where(a, ld("s11n", j), ld("s11", j))
# ENTRY (out 0-5): the coach is in the s12 pass itself. Its pixels (where s12 differs from s12nc, the same frames
# rendered without the coach) are smeared along x by half a frame of its travel (120 px), as a shutter would.
def hblur(a, n):
    c = np.cumsum(np.pad(a, ((0, 0), (n // 2 + 1, n - n // 2 - 1), (0, 0)), mode="edge"), axis=1); return (c[:, n:] - c[:, :-n]) / n
def car(f, i):
    if i > 6: return f
    nc = ld("s12nc", i); m = (np.abs(f - nc).max(-1, keepdims=True) > 10).astype(np.float32)
    if m.sum() < 50: return f
    return hblur(f * m, 120) + nc * (1 - hblur(m, 120))
# EXIT (out 274-278): the lens goes under the pond. It is taken as a port 0.9 m tall: the part of it below the surface
# shows the underwater pass (s11u), the part above the night run (s11n, lens held just over the water). The line
# between them is the surface where it meets the glass: a few low waves that travel, and a pale meniscus.
RUNC = json.loads(subprocess.check_output(["node", "-e", "import('./film/shots/_stanford_steady.mjs').then(m => process.stdout.write(JSON.stringify([m.WATER, m.tables.s11.map(c => c.pos[1])])))"]).decode().split("\n")[-1])
def under(f, i):
    j = i - B; y = RUNC[1][2 * j]; k = (RUNC[0]["y"] + RUNC[0]["up"] - y) / (RUNC[0]["up"] + RUNC[0]["down"])
    if k <= 0: return f
    w = ld("s11u", j)
    if k >= 1: return w
    x = xx[0]; ph = i * 1.9
    line = 540 * (1 - k) + 7 * np.sin(x / 151 + ph) + 4 * np.sin(x / 47 - 1.7 * ph) + 2 * np.sin(x / 19 + 2.3 * ph)
    d = yy - line[None]; a = np.clip(d + 0.5, 0, 1)[..., None]; o = f * (1 - a) + w * a
    men = np.clip(1 - np.abs(d - 2) / 3, 0, 1)[..., None] * 0.55
    return o * (1 - men) + np.array([120, 170, 172], np.float32) * men
for i in range(279):
    if i < A: f = ld("s12", i)
    elif i < 109: f = key(ld("s12", i), ld("s13", i - A))   # 109 on: the O is behind the lens (one-frame step)
    elif i < B: f = ld("s13", i - A)
    elif i < 190: f = disc(ld("s13", i - A), run(i - B, i), 2 * (i - A))
    else: f = run(i - B, i)
    if i < 7: f = car(f, i)
    if i >= 265: f = under(f, i)
    Image.fromarray(np.clip(f + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(out, "%04d.png" % i))
