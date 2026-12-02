#!/usr/bin/env python3
"""Transition #5 (film/POPUP.md): split-screen opener of the sports sequence, composited from rendered takes.

Six live panels slam in one per beat, each landing on its beat with a 2-frame overshoot and squeezing the ones
already there, so the frame is always full (1, 2 halves, 3 columns, then the bottom row) and ends as a 3 x 2 grid that
runs edge to edge with thin paper-white gutters between panels only. On the seventh beat the rowing panel pushes the other five off and fills the frame; its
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
CW, CH = (W - 2 * G) / 3, (H - G) / 2      # the grid runs edge to edge: gutters only between panels
HW = (W - G) / 2
col = lambda c: c * (CW + G)
# LAYOUT[n] = rects (x, y, w, h) of panels 0..n-1 once n panels are in. The frame is always full: each arrival squeezes
# the panels already there (1 full frame, 2 halves, 3 columns, then the bottom row arrives and splits in turn).
LAYOUT = [
    [],
    [(0, 0, W, H)],
    [(0, 0, HW, H), (HW + G, 0, HW, H)],
    [(col(0), 0, CW, H), (col(1), 0, CW, H), (col(2), 0, CW, H)],
    [(col(0), 0, CW, CH), (col(1), 0, CW, CH), (col(2), 0, CW, CH), (0, CH + G, W, CH)],
    [(col(0), 0, CW, CH), (col(1), 0, CW, CH), (col(2), 0, CW, CH), (0, CH + G, HW, CH), (HW + G, CH + G, HW, CH)],
    [(col(c), r * (CH + G), CW, CH) for r in (0, 1) for c in (0, 1, 2)],
]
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
    """Progress of panel k's arrival at frame f: 0 = still off, 1 = home, above 1 = overshoot. None = not yet in."""
    d = f - (beat(k) - SLAM)
    if d < 0: return None
    if d < SLAM: return ((d + 1) / (SLAM + 1)) ** 2
    return {0: 1.07, 1: 1.03}.get(d - SLAM, 1.0)   # lands on the beat 7% past home, 2 frames to settle

def ease(x): return x * x * (3 - 2 * x)   # the push starts and ends gently
lerp = lambda a, b, q: tuple(u + (v - u) * q for u, v in zip(a, b))

def rects(f):
    """Rects of the panels that are in at frame f."""
    n = sum(slam(k, f) is not None for k in range(6))
    q = slam(n - 1, f) if n > 1 else 1.0
    new = LAYOUT[n][n - 1]
    # the arriving panel starts just outside the frame edge it comes from, a gutter clear of the panel it pushes
    start = (new[0], H + G, new[2], new[3]) if n == 4 else (W + G, new[1], new[2], new[3])
    old = [lerp(a, b, q) for a, b in zip(LAYOUT[n - 1], LAYOUT[n])]
    R = old + [lerp(start, new, q)]
    e = ease(min(1, max(0, (f - PUSH + 1) / (PUSH_LEN + 1))))
    if e > 0:   # rowing grows to the frame; its right edge pushes the top row right, its lower edge the bottom row down
        R[0] = lerp(R[0], (0, 0, W, H), e)
        for k in (1, 2): R[k] = (R[0][0] + R[0][2] + G + (k - 1) * (CW + G), 0, CW, CH)
        for k in (3, 4, 5): R[k] = (R[k][0], R[0][1] + R[0][3] + G, CW, CH)
    return R

def frame(takes, f, cache={}):
    out = Image.new("RGB", (W, H), PAPER)
    for p, (x, y, w, h) in zip(P, rects(f)):
        if x >= W or y >= H: continue
        im = Image.open(takes + "/%s/f%06d.png" % (p["take"], p["f0"] + f)).convert("RGB")
        # cover-fit the 16:9 take into the rect (centre crop)
        sc = max(w / W, h / H); sw, sh = w / sc, h / sc
        sx = min(max(p["cx"] * W - sw / 2, 0), W - sw); sy = (H - sh) / 2
        iw, ih = max(1, round(x + w) - round(x)), max(1, round(y + h) - round(y))
        out.paste(im.resize((iw, ih), Image.LANCZOS, box=(sx, sy, sx + sw, sy + sh)), (round(x), round(y)))
    return out

if __name__ == "__main__":
    takes, outd, first = sys.argv[1], sys.argv[2], int(sys.argv[3])
    n = N + PUSH_LEN
    for f in range(n): frame(takes, f).convert("RGBA").save(outd + "/f%06d.png" % (first + f))
    print(n)
