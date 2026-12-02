#!/usr/bin/env python3
"""Composites the stanford delivery frames (279, 960x540) from the four rendered passes. Run by ring_stanford.sh.
out 0-3      end wall of Home's last train carriage slides off to the right over the fall (2D, film-only)
out 0-75     s12 (tower drop, alley, Oval, paper title standing up)
out 76-108   s12 over s13: the Quad push is seen through the key-green counter of the title's O; from 109 it fills the frame
out 112-177  s13 (Main Quad push toward Memorial Church)
out 178-189  s13 over s11: the run is seen in the key-green disc growing out of the church emblem
out 190-278  s11 (run), night (s11n) switching on in eight slanted bands, one per sixteenth, out 223-248
out 274-278  the waterline rises up the lens (2D, film-only); 278 is all water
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
# ENTRY (out 0-3; frame 0 is all wall): the end wall of Home's last train carriage slides off to the right (240 px/frame), uncovering the fall.
# Flat dark teal with a darker trailing edge post and a cream waist stripe; WALL/speed are placeholders until Home sends its values.
WALL, WV = np.array([22, 66, 70], np.float32), 240
def wall(f, i):
    e = WV * i                       # x of the wall's trailing (left) edge
    if e >= 960: return f
    w = np.broadcast_to(WALL, f.shape).copy(); w[(yy > 300) & (yy < 318)] = [196, 186, 150]; w[(xx - e) < 14] = WALL * 0.45
    return np.where((xx >= e)[..., None], w, f)
# EXIT (out 274-278): the lens goes under the pond. The waterline rises as a hard horizontal edge; below it is dark
# blue-green water with rising bubbles; the last frame is all water.
UNDER = {274: 0.2, 275: 0.45, 276: 0.72, 277: 0.92, 278: 1.0}; WATER = np.array([12, 56, 64], np.float32)
rng = np.random.default_rng(7); BUB = [(rng.uniform(0, 960), rng.uniform(0, 700), rng.uniform(2, 7)) for _ in range(46)]
def under(f, i):
    if i not in UNDER: return f
    y0 = 540 * (1 - UNDER[i]); w = WATER[None, None] * (1.12 - 0.24 * yy / 540)[..., None]
    for bx, by, br in BUB:
        cy = by - 16 * (i - 274) * (0.6 + br / 7)
        w = w + (np.clip(br + 0.5 - np.hypot(xx - bx, yy - cy), 0, 1) * 0.3)[..., None] * (np.array([170, 215, 215], np.float32) - w)
    w[np.abs(yy - y0 - 1) < 1.5] = [70, 130, 135]
    return np.where((yy >= y0)[..., None], w, f)
for i in range(279):
    if i < A: f = ld("s12", i)
    elif i < 109: f = key(ld("s12", i), ld("s13", i - A))   # 109 on: the O is behind the lens (one-frame step)
    elif i < B: f = ld("s13", i - A)
    elif i < 190: f = disc(ld("s13", i - A), run(i - B, i), 2 * (i - A))
    else: f = run(i - B, i)
    f = under(wall(f, i), i)
    Image.fromarray(np.clip(f + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(out, "%04d.png" % i))
