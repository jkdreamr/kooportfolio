"""korea-day 4K against the approved cut. Run from film/out: python3 ../qa/korea-day-4k-compare.py [k4/seq] [v18/seq]
Each 4K frame is box-downscaled to 960x540 and compared with the approved frame; writes k4/compare.txt with the
mean abs difference of every frame and the list of frames over 4/255."""
import sys
import numpy as np
from PIL import Image

a = sys.argv[1] if len(sys.argv) > 1 else "k4/seq"
b = sys.argv[2] if len(sys.argv) > 2 else "v18/seq"
rows, over = [], []
for k in range(279):
    x = np.asarray(Image.open(f"{a}/f{k:06d}.png").convert("RGB").resize((960, 540), Image.BOX)).astype(float)
    y = np.asarray(Image.open(f"{b}/f{k:06d}.png").convert("RGB")).astype(float)
    d = np.abs(x - y)
    m = float(d.mean())
    rows.append(f"{k:3d}  mean {m:5.2f}  luma4k {x.mean():6.1f}  lumaLo {y.mean():6.1f}  pixels>24: {100 * float((d.max(2) > 24).mean()):5.2f}%")
    if m > 4: over.append(k)
out = "\n".join(rows) + f"\n\nframes over 4/255: {over if over else 'none'}\nmax {max(float(r.split()[2]) for r in rows):.2f}\n"
open("k4/compare.txt", "w").write(out)
print(out[-400:])
