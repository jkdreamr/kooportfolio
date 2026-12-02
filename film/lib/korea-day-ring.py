#!/usr/bin/env python3
"""Assemble film/out/v3/korea-day.mp4 (ring chain, film/RINGS.md: 279 frames, IN #000000, OUT #FF7A1A).
Render first, 30 fps, one pass per shot, dev server on :5199:
  FILM_GL=swiftshader node film/harness/render.mjs film/shots/j1.mjs --w 960 --h 540 --fps 30 --to 112 --out film/out/r_j1
  FILM_GL=swiftshader node film/harness/render.mjs film/shots/j2.mjs --w 960 --h 540 --fps 30 --out film/out/r_j2
  FILM_GL=swiftshader node film/harness/render.mjs film/shots/j3.mjs --w 960 --h 540 --fps 30 --to 55 --out film/out/r_j3
Run from film/out. Frames: 2 black, j1 1..40 (intake pull-out), j1 42..111 (chase, fog, wing), j2 0..111, j3 0..54."""
import os, subprocess
import numpy as np
from PIL import Image
src = [None, None] + [f"r_j1/f{i:06d}.png" for i in range(1, 112) if i != 41] + [f"r_j2/f{i:06d}.png" for i in range(112)] + [f"r_j3/f{i:06d}.png" for i in range(55)]
assert len(src) == 279
OUT = np.array([0xFF, 0x7A, 0x1A], float)
os.makedirs("v3/seq", exist_ok=True)
for k, s in enumerate(src):
    a = np.zeros((540, 960, 3)) if s is None else np.asarray(Image.open(s).convert("RGB").resize((960, 540)), float)
    if k in (277, 278): a[:] = OUT  # inside the lantern: graded to the exact join colour
    if k == 2: a *= 0.45  # join grade out of the exact black
    if k == 3: a *= 0.8
    if k in (275, 276):  # lantern paper toward the exact glow
        w = {275: 0.35, 276: 0.7}[k]; m = (a[..., 0] > 180) & (a[..., 2] < 90); a[m] = a[m] * (1 - w) + OUT * w
    Image.fromarray(a.round().clip(0, 255).astype("uint8")).save(f"v3/seq/f{k:06d}.png")
subprocess.run("ffmpeg -v error -y -framerate 30 -i v3/seq/f%06d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf scale=out_color_matrix=bt709:out_range=tv v3/korea-day.mp4".split(), check=True)
