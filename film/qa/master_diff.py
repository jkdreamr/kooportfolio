#!/usr/bin/env python3
"""master_diff.py MASTER(mp4|dir) APPROVED(mp4|dir) [THRESH=4]  -- scale the master to the approved cut's size (area average)
and print the mean absolute difference per frame (0-255), listing every frame over THRESH. Also the master's own
neighbour differences (duplicates) and mean luma per frame. Writes side-by-side PNGs of flagged frames to $DUMP if set."""
import sys, os, subprocess, numpy as np, cv2
def frames(p, w, h):
    if os.path.isdir(p):
        for n in sorted(f for f in os.listdir(p) if f.endswith(".png")):
            yield cv2.resize(cv2.imread(f"{p}/{n}"), (w, h), interpolation=cv2.INTER_AREA)
    else:
        pr = subprocess.Popen(["ffmpeg", "-v", "error", "-i", p, "-vf", f"scale={w}:{h}:flags=area", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
        while True:
            b = pr.stdout.read(w * h * 3)
            if len(b) < w * h * 3: break
            yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
W, H = 960, 540; th = float(sys.argv[3]) if len(sys.argv) > 3 else 4.0; prev = None; bad = []; n = 0; dump = os.environ.get("DUMP")
for i, (a, b) in enumerate(zip(frames(sys.argv[1], W, H), frames(sys.argv[2], W, H))):
    d = np.abs(a.astype(np.float32) - b).mean(); nd = -1 if prev is None else np.abs(a.astype(np.float32) - prev).mean(); prev = a.astype(np.float32); n += 1
    luma = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).mean()
    print(f"{i:4d} diff {d:6.3f} neighbour {nd:6.3f} luma {luma:6.2f}{'  OVER' if d > th else ''}{'  DUPLICATE' if 0 <= nd < 0.01 else ''}")
    if d > th:
        bad.append(i)
        if dump: cv2.imwrite(f"{dump}/d{i:04d}.png", np.vstack([a, b]))
print(f"{n} frames compared; over {th}/255: {bad if bad else 'none'}")
