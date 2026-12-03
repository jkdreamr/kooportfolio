#!/usr/bin/env python3
"""Rowing IN + split-screen opener of the sports sequence (transition #5, film/POPUP.md), composited from rendered takes.

The rowing take (s3N) is one uncut take for the whole of local frames 0-110.
IN (waterline): the first frames are under water in the colour Stanford ends on, RGB (11, 56, 64); the waterline is a
hard, slightly wavy, moving edge that drops down the lens and the picture above it is the rowing take. The engine has
nothing below the rowing surface but fog (a below-surface render is one flat colour), so the water below the line is a
card with depth: lighter just under the surface line, darker toward the bottom of the frame.
Panels: the left column of the 3 x 2 grid (two cells) hard-cuts in over the full-frame rowing picture on beat 2 and the
right column on beat 3, each in ONE frame at its final cells, so rowing is a clean full-height band between them. On
beat 4 the last panel lands and rowing drops into its own cell: six equal cells (the whole rowing picture, centre crop at the cell's aspect). Nothing slides,
no panel is re-cropped or re-scaled between slams, gutters are a constant width and colour and only change on slam
frames. On the last slam frame the five panels go in one frame and rowing is full frame again (it never stopped).
Each panel is a fixed centre crop of its take at the cell's aspect, played frame for frame, with one constant gain per
panel so the panels' mean luma sits near the rowing cell's.
OUT of rowing: the lens sinks back under the same waterline and is under water for the last 3 frames; `sheet` carries
the same water over the cut: it still covers the lens on the first frame of the next shot and falls away down the frame.

usage: split_open.py <takes dir> <out dir> <first out index>  -> writes 111 frames, prints 111
"""
import sys
import numpy as np
from PIL import Image, ImageStat, ImageDraw

W, H, G = 960, 540, 6
PAPER = (244, 241, 234)
BEAT, FILM0 = 13.95, 1172
beat = lambda k: round((84 + k) * BEAT - FILM0)   # local frame of the k-th beat of the sequence
N = 111
CW, CH = (W - 2 * G) / 3, (H - G) / 2
cell = lambda c, r: (round(c * (CW + G)), round(r * (CH + G)), round(c * (CW + G) + CW), round(r * (CH + G) + CH))
ROW_CELL = (1, 0)                                  # rowing's own cell from the full-grid slam
GRID = beat(4)                                     # the frame becomes the full 3 x 2 grid
OUT = beat(6)                                      # panels leave, rowing full frame
# panel: take, source frame at its slam, cell, slam frame
P = [
    dict(take="s9J", src=0, cell=(0, 0), at=beat(2)),    # football  } left column
    dict(take="s6hits", src=148, cell=(0, 1), at=beat(2)),   # badminton }
    dict(take="s7J", src=0, cell=(2, 0), at=beat(3)),    # golf  } right column
    dict(take="s5L", src=4, cell=(2, 1), at=beat(3)),        # skate }
    dict(take="r45J", src=12, cell=(1, 1), at=GRID),         # basketball; rowing takes the cell above it
]
SLAMS = sorted({p["at"] for p in P} | {OUT})
UNDER = (11, 56, 64)                               # Stanford's last frame
# Waterline: height of the surface line as a fraction of the frame height from the top (negative: above the frame,
# the lens is fully under water). Above the line is the rowing take, below it the underwater card.
# IN: frames 0-2 fully under water, the line drops over 5 frames as the lens rises through the surface.
# OUT: the line comes back up over 4 frames and the lens is under water for the last 3.
WATER = {0: -0.60, 1: -0.40, 2: -0.18, 3: 0.10, 4: 0.30, 5: 0.52, 6: 0.74, 7: 0.92,
         N - 7: 0.85, N - 6: 0.60, N - 5: 0.35, N - 4: 0.12, N - 3: -0.15, N - 2: -0.38, N - 1: -0.60}
luma = lambda im: ImageStat.Stat(im.convert("L")).mean[0]

def crop(im, c):
    x0, y0, x1, y1 = cell(*c); w, h = x1 - x0, y1 - y0
    sw = H * w / h
    return im.resize((w, h), Image.LANCZOS, box=((W - sw) / 2, 0, (W + sw) / 2, H))

def under(f, w):
    """Underwater card and its mask for frame f with the surface line at w: the Stanford colour at mid-depth, lighter
    in a band just under the (wavy, travelling) surface line, darker toward the bottom of the frame."""
    xs = np.arange(W)
    line = w * H + 5 * np.sin(xs / 70 + f * 0.9) + 3 * np.sin(xs / 23 - f * 1.4)
    d = (np.arange(H)[:, None] - line[None, :]) / H           # depth below the line, in frame heights
    yy = np.arange(H)[:, None] / H
    k = 1.15 - 0.30 * yy + 0.55 * np.clip(1 - d / 0.35, 0, 1) ** 2 + 0.30 * max(0.0, 0.60 + min(w, 0.0))   # lighter as the lens nears the surface
    rgb = np.clip(np.array(UNDER)[None, None, :] * k[:, :, None], 0, 255).round().astype(np.uint8)
    return Image.fromarray(rgb, "RGB"), Image.fromarray(((d >= 0) * 255).astype(np.uint8), "L")

def main(takes, outd, first):
    src = lambda take, i: Image.open("%s/%s/f%06d.png" % (takes, take, i)).convert("RGB")
    row = [src("s3N", f) for f in range(N)]
    target = sum(luma(crop(row[f], ROW_CELL)) for f in range(GRID, OUT)) / (OUT - GRID)
    for p in P:
        p["im"] = [crop(src(p["take"], p["src"] + f - p["at"]), p["cell"]) for f in range(p["at"], OUT)]
        m = sum(luma(i) for i in p["im"]) / len(p["im"])
        want = min(max(m, target - 12), target + 12)
        p["gain"] = want / m; p["luma"] = (m, want)
    for f in range(N):
        out = row[f].copy()
        if f < OUT:
            on = [p for p in P if f >= p["at"]]
            if f >= GRID:   # six equal cells on paper gutters; rowing in its own cell
                out = Image.new("RGB", (W, H), PAPER)
                out.paste(crop(row[f], ROW_CELL), cell(*ROW_CELL)[:2])
            for k in (0, 1):
              for p in on:
                x0, y0, x1, y1 = cell(*p["cell"])
                if k == 0 and f < GRID: out.paste(PAPER, (max(0, x0 - G), 0, min(W, x1 + G), H))   # the column's gutters, full height
                if k == 1: out.paste(p["im"][f - p["at"]].point(lambda v, g=p["gain"]: min(255, round(v * g))), (x0, y0))
        w = WATER.get(f)
        if w is not None:
            card, m = under(f, w)
            out.paste(card, (0, 0), m)
        out.convert("RGBA").save(outd + "/f%06d.png" % (first + f))
    print("slams", SLAMS, "target", round(target), "panels", [(p["take"], round(p["luma"][0]), round(p["luma"][1])) for p in P], file=sys.stderr)
    print(N)

SHEET = [-0.36, 0.05, 0.38, 0.70]   # surface line on the first frames of the shot after rowing: the water falls away

def sheet(d, first):
    for i, w in enumerate(SHEET):
        fn = d + "/f%06d.png" % (first + i)
        out = Image.open(fn).convert("RGB")
        card, m = under(N + i, w)
        out.paste(card, (0, 0), m)
        out.convert("RGBA").save(fn)

if __name__ == "__main__":
    if sys.argv[1] == "sheet": sheet(sys.argv[2], int(sys.argv[3])); sys.exit()
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
