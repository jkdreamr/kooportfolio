#!/usr/bin/env python3
"""Transition #5 (film/POPUP.md): split-screen opener of the sports sequence, composited from rendered takes.

Six live panels (3 x 2) slam in one per beat, each landing on its beat with a 2-frame overshoot, on paper white with
thin paper-white gutters. On the seventh beat the rowing panel pushes the other five off and fills the frame; its
picture is the rowing take itself, so the full-frame rowing shot that follows is the same take, uncut.
Every panel plays its take frame for frame (no retiming).

usage: split_open.py <takes dir> <out dir> <first out index>   -> writes N frames f%06d.png, prints N
"""
import sys
from PIL import Image

W, H, G = 960, 540, 6                      # frame, gutter
PAPER = (244, 241, 234)                     # #F4F1EA
BEAT, FILM0 = 13.95, 1172                   # frames per beat at 30 fps; film frame of the sequence's frame 0
beat = lambda k: round((84 + k) * BEAT - FILM0)   # local frame of the k-th beat of the sequence
N, PUSH, PUSH_LEN = beat(6), beat(6), 9  # opener length; push starts on beat 6 (the caller continues it)
CW, CH = (W - 4 * G) / 3, (H - 3 * G) / 2
cell = lambda c, r: (G + c * (CW + G), G + r * (CH + G))
# panel: take, source frame shown at local frame 0, cell, direction it slams in from, horizontal centre of the crop
P = [
    dict(take="s3J", f0=3, cell=(0, 0), frm=(-1, 0), cx=0.50),      # rowing (the one that stays)
    dict(take="s6hits", f0=120, cell=(1, 0), frm=(0, -1), cx=0.50),  # badminton
    dict(take="s5L", f0=-23, cell=(2, 0), frm=(1, 0), cx=0.50),      # skate
    dict(take="s9J", f0=-39, cell=(0, 1), frm=(-1, 0), cx=0.50),     # football
    dict(take="s7J", f0=-53, cell=(1, 1), frm=(0, 1), cx=0.50),      # golf
    dict(take="r45J", f0=-67, cell=(2, 1), frm=(1, 0), cx=0.50),     # basketball
]
SLAM = 3                                    # frames of travel before the beat

def slam(k, f):
    """Offset factor of panel k at frame f: 1 = fully off, 0 = home, negative = overshoot. None = not yet in."""
    d = f - (beat(k) - SLAM)
    if d < 0: return None
    if d < SLAM: return 1 - ((d + 1) / (SLAM + 1)) ** 2 * 1.0
    return {0: -0.07, 1: -0.03}.get(d - SLAM, 0.0)   # lands on the beat 7% past home, 2 frames to settle

def ease(x): return x * x * (3 - 2 * x)   # the push starts and ends gently

def frame(takes, f, cache={}):
    out = Image.new("RGB", (W, H), PAPER)
    e = ease(min(1, max(0, (f - PUSH + 1) / (PUSH_LEN + 1))))
    # the rowing panel's rect grows from its cell to the frame; the rest are pushed right and down by its edges
    x0, y0 = cell(0, 0)
    rx, ry, rw, rh = x0 * (1 - e), y0 * (1 - e), CW + (W - CW) * e, CH + (H - CH) * e
    for k, p in enumerate(P):
        s = slam(k, f)
        if s is None: continue
        src = takes + "/%s/f%06d.png" % (p["take"], p["f0"] + f)
        im = Image.open(src).convert("RGB")
        c, r = p["cell"]
        if k == 0: x, y, w, h = rx, ry, rw, rh
        else:
            x, y = cell(c, r); w, h = CW, CH
            if r > 0: y = ry + rh + G         # bottom row: pushed straight down by the rowing panel's lower edge
            else: x = rx + rw + G + (c - 1) * (CW + G)   # top row: pushed right by its right edge
        x += p["frm"][0] * s * (W * 0.75); y += p["frm"][1] * s * (H * 0.75)
        # cover-fit the 16:9 take into the rect (centre crop)
        sc = max(w / W, h / H); sw, sh = w / sc, h / sc
        sx = min(max(p["cx"] * W - sw / 2, 0), W - sw); sy = (H - sh) / 2
        iw, ih = max(1, round(w)), max(1, round(h))
        tile = im.resize((iw, ih), Image.LANCZOS, box=(sx, sy, sx + sw, sy + sh))
        out.paste(tile, (round(x), round(y)))
    return out

if __name__ == "__main__":
    takes, outd, first = sys.argv[1], sys.argv[2], int(sys.argv[3])
    n = N + PUSH_LEN
    for f in range(n): frame(takes, f).convert("RGBA").save(outd + "/f%06d.png" % (first + f))
    print(n)
