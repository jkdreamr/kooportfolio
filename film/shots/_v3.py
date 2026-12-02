#!/usr/bin/env python3
"""Ring chain v3 reveal: film/out/v3/reveal.mp4 (391 f, 960x540, 30 fps) from the 30-fps preview frames.
Order (preview frames): t0 28, k1 28, k2 42, r3a 28, r1 f28-55, g1 42, g2 195. Edit-only grades: the site's
post-processing lifts flat black to (0,6,33), keyed back to #000000; frames 0-1 are solid #F4F1EA (IN colour) and
frames 2-9 mix from it to the rendered typewriter sheet."""
import glob, os, subprocess, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), "..", "out")
parts = [("t0", 0, 28), ("k1", 0, 28), ("k2", 0, 42), ("r3a", 0, 28), ("r1", 28, 56), ("g1", 0, 42), ("g2", 0, 195)]
files = []
for sid, a, b in parts:
    fs = sorted(glob.glob(f"{OUT}/{sid}_960x540_30/f*.png")); assert len(fs) >= b, (sid, len(fs)); files += fs[a:b]
assert len(files) == 391, len(files)
tmp = f"{OUT}/v3tmp"; os.makedirs(tmp, exist_ok=True); os.makedirs(f"{OUT}/v3", exist_ok=True)
white = np.array([0xF4, 0xF1, 0xEA], float)
for i, f in enumerate(files):
    im = np.asarray(Image.open(f).convert("RGB")).astype(float)
    key = (np.abs(im - np.array([0, 6, 33.0])).max(axis=2) <= 3)
    im[key] = 0
    if i < 10: w = 1 if i < 2 else 1 - (i - 1) / 9; im = im * (1 - w) + white * w
    Image.fromarray(im.round().astype(np.uint8)).save(f"{tmp}/{i:06d}.png")
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", f"{OUT}/v3/reveal.mp4"])
