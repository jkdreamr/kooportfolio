# Neighbouring-frame mean abs diff (MAD) and mean luma per frame of an MP4; lists frames whose MAD > K x the local median
# (window +-8 frames). Usage: scan_diff.py file.mp4 [K=3.5]
import sys, subprocess, numpy as np
f = sys.argv[1]; K = float(sys.argv[2]) if len(sys.argv) > 2 else 3.5; W, H = 320, 180
raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", f, "-vf", f"scale={W}:{H}", "-pix_fmt", "gray", "-f", "rawvideo", "-"])
a = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
d = np.abs(a[1:] - a[:-1]).mean((1, 2)); luma = a.mean((1, 2))
for i in range(len(d)):
    med = np.median(d[max(0, i - 8):i + 9])
    if d[i] > K * med: print("frame %d: MAD %.1f = %.1fx local median %.1f, luma %.1f -> %.1f" % (i + 1, d[i], d[i] / med, med, luma[i], luma[i + 1]))
if "-v" in sys.argv:
    for i in range(len(d)): print(i + 1, "%.1f %.1f" % (d[i], luma[i + 1]))
