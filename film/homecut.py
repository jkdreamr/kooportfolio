#!/usr/bin/env python3
"""Home sequence: 670 frames at 30 fps, ONE shot (film/shots/ja.mjs), one render run, no cut inside. Writes home.mp4,
popup_proof.mp4 (first 558) and h0.mp4 (first 223), then reports: duplicate frames, neighbouring-frame mean abs diff
above 3.5x the local median (window 15), ffmpeg scene scores over 0.25, and the last frame's mean RGB / coverage.
Usage: homecut.py [frame dir]."""
import glob, os, subprocess, shutil, sys, statistics
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.abspath(__file__)); V = sys.argv[1] if len(sys.argv) > 1 else R + "/out/v7/k1"; O = R + "/out/v3"; S = R + "/out/v7/seq"
a = sorted(glob.glob(V + "/*.png")); assert len(a) == 670, len(a)
shutil.rmtree(S, ignore_errors=True); os.makedirs(S); os.makedirs(O, exist_ok=True)
for i, f in enumerate(a): os.symlink(os.path.abspath(f), f"{S}/{i:05d}.png")
enc = ["-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
for name, n in (("home", 670), ("popup_proof", 558), ("h0", 223)):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png", "-frames:v", str(n), *enc, f"{O}/{name}.mp4"], check=True)
prev = None; d = []
for f in a:
    im = np.asarray(Image.open(f).convert("RGB").resize((240, 135)), dtype=np.int16)
    if prev is not None: d.append(float(np.abs(im - prev).mean()))
    prev = im
dups = [i + 1 for i, v in enumerate(d) if v < 0.02]
spikes = []
for i, v in enumerate(d):
    w = d[max(0, i - 7):i + 8]; m = statistics.median(w)
    if m > 0 and v > 3.5 * m: spikes.append((i + 1, round(v, 2), round(m, 2)))
sc = subprocess.run(["ffmpeg", "-loglevel", "info", "-i", O + "/home.mp4", "-vf", "select='gt(scene,0.25)',showinfo", "-f", "null", "-"], capture_output=True, text=True).stderr
cuts = [int(round(float(l.split("pts_time:")[1].split()[0]) * 30)) for l in sc.splitlines() if "pts_time:" in l]
last = np.asarray(Image.open(a[-1]).convert("RGB"), dtype=np.float32)
print("dups", dups); print("spikes (frame, diff, local median)", spikes); print("scene>0.25", cuts)
print("last frame mean RGB", [round(float(x), 1) for x in last.reshape(-1, 3).mean(0)], "std", [round(float(x), 1) for x in last.reshape(-1, 3).std(0)])
