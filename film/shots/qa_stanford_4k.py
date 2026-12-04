#!/usr/bin/env python3
"""QA for the 4K stanford delivery. qa_stanford_4k.py <4k.mp4> <approved 960x540.mp4> <workdir>
1. Downscales every 4K frame to 960x540 (area filter) and lists frames whose mean absolute difference to the approved
   cut exceeds 4/255, with the 96x54 block where the difference is largest.
2. Duplicate-frame scan (MAD to the previous 4K frame < 0.05/255) and frame-to-frame spike scan (a frame whose MAD to
   the previous frame is more than 2.5x the median of its four neighbours' and above 3/255), on the 4K file.
Decoded frames go under <workdir> (film/out, ignored)."""
import sys, os, subprocess, glob, json, numpy as np
from PIL import Image
mp4, ref, wd = sys.argv[1:4]
for name, src, vf in (("d540", mp4, "scale=960:540:flags=area"), ("r540", ref, "null"), ("q4k", mp4, "scale=960:540:flags=neighbor")):
    d = os.path.join(wd, name); os.makedirs(d, exist_ok=True)
    for f in glob.glob(d + "/*.png"): os.remove(f)
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", vf, "-start_number", "0", d + "/%04d.png"])
ld = lambda n, i: np.asarray(Image.open(os.path.join(wd, n, "%04d.png" % i)).convert("RGB")).astype(np.float32)
N = len(glob.glob(os.path.join(wd, "d540", "*.png"))); rows = []; over = []
for i in range(N):
    d = np.abs(ld("d540", i) - ld("r540", i)); m = float(d.mean())
    b = d.mean(2).reshape(10, 54, 10, 96).mean((1, 3)); by, bx = np.unravel_index(b.argmax(), b.shape)
    rows.append({"frame": i, "mad": round(m, 3), "worst_block": [int(bx), int(by)], "worst_block_mad": round(float(b.max()), 2)})
    if m > 4: over.append(i)
# Motion scan on point-sampled 4K pixels (every 4th pixel, no filtering, so a repeated frame reads as exactly 0).
step = []; prev = None
for i in range(N):
    c = ld("q4k", i); step.append(0.0 if prev is None else float(np.abs(c - prev).mean())); prev = c
dup = [i for i in range(1, N) if step[i] < 0.05]
spike = []
for i in range(2, N - 2):
    nb = np.median([step[i - 2], step[i - 1], step[i + 1], step[i + 2]])
    if step[i] > 3 and step[i] > 2.5 * nb: spike.append((i, round(step[i], 2), round(float(nb), 2)))
json.dump({"frames": rows, "over_4": over, "duplicates": dup, "spikes": spike, "step": [round(s, 3) for s in step]}, open(os.path.join(wd, "qa.json"), "w"))
print("frames", N, "mean MAD %.3f max %.3f" % (np.mean([r["mad"] for r in rows]), max(r["mad"] for r in rows)))
print("over 4/255:", [(i, rows[i]["mad"], rows[i]["worst_block"]) for i in over])
print("duplicates:", dup); print("spikes (frame, step, neighbour median):", spike)
