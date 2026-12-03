#!/usr/bin/env python3
"""card.py CLOSEDIR CARDDIR [HEAL=111]: paper_close end card, written over frames HEAL..278 of CLOSEDIR in place.
A = CLOSEDIR frame HEAL (the healed real page, nav hidden) and B = CARDDIR/f000000.png (the same page, same sheet, with the
nav, the typewriter line and the domain drawn by the page's own rasteriser; boxes in CARDDIR/meta.json, CSS px).
Nothing is drawn here except the caret and one slow, wide shade of light: pixels are switched from A to B box by box, in hard
steps: nav links on HEAL+14, +28, +42; the line types on from HEAL+56, one character every 2 frames; the domain on the
next beat after it ends. The caret blinks 8 on / 8 off. The shade drifts left to right the whole time, so no two
consecutive frames are equal."""
import sys, json, numpy as np
from PIL import Image
cd, bd = sys.argv[1], sys.argv[2]; H0 = int(sys.argv[3]) if len(sys.argv) > 3 else 111; N = 279
ld = lambda p: np.asarray(Image.open(p).convert("RGB"), np.float32) / 255
A, B = ld(f"{cd}/f{H0:06d}.png"), ld(f"{bd}/f000000.png")
c = json.load(open(f"{bd}/meta.json"))[0]["card"]; h, w = A.shape[:2]; k = w / c["vw"]
px = lambda b, pad=2: (max(0, int(b[0] * k) - pad), max(0, int(b[1] * k) - pad), min(w, int(np.ceil(b[2] * k)) + pad), min(h, int(np.ceil(b[3] * k)) + pad))
nav = c["nav"]; steps = [(H0 + 14, [nav[0]]), (H0 + 28, nav[1:3]), (H0 + 42, nav[3:5])]
T0 = H0 + 56; chars = c["chars"]; Tend = T0 + 2 * len(chars); TD = H0 + 14 * int(np.ceil((Tend - H0) / 14))
ink = B[px(chars[0], 0)[1]:px(chars[0], 0)[3], px(chars[0], 0)[0]:px(chars[0], 0)[2]].reshape(-1, 3).min(0)
yy, xx = np.mgrid[0:h, 0:w]
print(f"nav steps {[s[0] for s in steps]}, typing {T0}-{Tend - 1}, domain {TD}")
for i in range(H0, N):
    out = A.copy()
    def show(b, pad=2):
        x0, y0, x1, y1 = px(b, pad); out[y0:y1, x0:x1] = B[y0:y1, x0:x1]
    for t, bs in steps:
        if i >= t:
            for b in bs: show(b)
    n = min(len(chars), max(0, (i - T0) // 2 + 1)) if i >= T0 else 0
    for b in chars[:n]: show(b, 0)
    if i >= TD: show(c["domain"])
    if i >= T0 and ((i - T0) // 8) % 2 == 0:
        b = chars[n - 1] if n else chars[0]; x = int((b[2] if n else b[0]) * k) + 2
        y0, y1 = int(b[1] * k) + 2, int(b[3] * k) - 1; out[y0:y1, x:x + 2] = ink
    cx = (i - H0) / (N - H0) * 1.6 * w
    e = min(1, (i - H0) / 28)  # the shade comes up from nothing over 28 frames, so frame HEAL is not a step
    out = out * (1 - 0.035 * e * (0.5 + 0.5 * np.sin(2 * np.pi * (xx + 0.35 * yy - cx) / (1.3 * w))))[..., None]
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{cd}/f{i:06d}.png")
