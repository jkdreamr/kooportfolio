#!/usr/bin/env python3
"""Rowing IN + split-screen opener of the sports sequence (transition #5, film/POPUP.md), composited from rendered takes.

The rowing take (s3N) plays full frame, uncut, under everything for the whole of local frames 0-110.
IN (waterline): the first frames are under water; the waterline is a hard horizontal edge that drops down the lens and
the picture above it is the rowing take. Below the line is one flat underwater colour (UNDER, the colour Stanford ends on).
Panels: five panels hard-cut in over the rowing picture, each in ONE frame on a beat at its final cell of a 3 x 2 grid
(1 -> 2 -> 3 -> 6 pictures, rowing is the one that stays in its cell). Nothing slides, no panel is ever re-cropped or
re-scaled, gutters are a constant width and colour and only change on slam frames. On the last slam frame the five
panels go in one frame and rowing is full frame again (it never stopped).
Each panel is a fixed centre crop of its take at the cell's aspect, played frame for frame, with one constant gain per
panel so the panels' mean luma sits near the rowing cell's.

usage: split_open.py <takes dir> <out dir> <first out index> [underwater rrggbb]  -> writes 111 frames, prints 111
"""
import sys
from PIL import Image, ImageStat

W, H, G = 960, 540, 6
PAPER = (244, 241, 234)
BEAT, FILM0 = 13.95, 1172
beat = lambda k: round((84 + k) * BEAT - FILM0)   # local frame of the k-th beat of the sequence
N = 111
CW, CH = (W - 2 * G) / 3, (H - G) / 2
cell = lambda c, r: (round(c * (CW + G)), round(r * (CH + G)), round(c * (CW + G) + CW), round(r * (CH + G) + CH))
ROW_CELL = (1, 0)                                  # the cell rowing is left in
OUT = beat(6)                                      # panels leave, rowing full frame
# panel: take, source frame at its slam, cell, slam frame
P = [
    dict(take="s6hits", src=148, cell=(2, 0), at=beat(2)),   # badminton
    dict(take="s5L", src=4, cell=(0, 0), at=beat(3)),        # skate
    dict(take="s9J", src=6, cell=(0, 1), at=beat(4)),        # football
    dict(take="s7J", src=4, cell=(1, 1), at=beat(4)),        # golf
    dict(take="r45J", src=12, cell=(2, 1), at=beat(4)),      # basketball
]
SLAMS = sorted({p["at"] for p in P} | {OUT})
WATER = [0.0, 0.10, 0.30, 0.52, 0.74, 0.92]   # waterline height (fraction of frame from the top) per frame; then clear
SINK = {N - 4: 0.80, N - 3: 0.52, N - 2: 0.22, N - 1: 0.0}   # OUT of rowing: the lens sinks back under, the waterline climbs the lens
luma = lambda im: ImageStat.Stat(im.convert("L")).mean[0]

def crop(im, c):
    x0, y0, x1, y1 = cell(*c); w, h = x1 - x0, y1 - y0
    sw = H * w / h
    return im.resize((w, h), Image.LANCZOS, box=((W - sw) / 2, 0, (W + sw) / 2, H))

def main(takes, outd, first, under):
    src = lambda take, i: Image.open("%s/%s/f%06d.png" % (takes, take, i)).convert("RGB")
    row = [src("s3N", f) for f in range(N)]
    target = sum(luma(row[f].crop(cell(*ROW_CELL))) for f in range(SLAMS[0], OUT)) / (OUT - SLAMS[0])
    for p in P:
        p["im"] = [crop(src(p["take"], p["src"] + f - p["at"]), p["cell"]) for f in range(p["at"], OUT)]
        m = sum(luma(i) for i in p["im"]) / len(p["im"])
        want = min(max(m, target - 12), target + 12)
        p["gain"] = want / m; p["luma"] = (m, want)
    for f in range(N):
        out = row[f].copy()
        if f < OUT:
            on = [p for p in P if f >= p["at"]]
            for p in on:   # gutter: a paper frame round each panel that is in, clipped to the picture
                x0, y0, x1, y1 = cell(*p["cell"]); out.paste(PAPER, (max(0, x0 - G), max(0, y0 - G), min(W, x1 + G), min(H, y1 + G)))
            for p in on:
                im = p["im"][f - p["at"]]
                out.paste(im.point(lambda v, g=p["gain"]: min(255, round(v * g))), cell(*p["cell"])[:2])
        w = WATER[f] if f < len(WATER) else SINK.get(f)
        if w is not None: out.paste(under, (0, round(w * H), W, H))
        out.convert("RGBA").save(outd + "/f%06d.png" % (first + f))
    print("slams", SLAMS, "target", round(target), "panels", [(p["take"], round(p["luma"][0]), round(p["luma"][1])) for p in P], file=sys.stderr)
    print(N)

if __name__ == "__main__":
    u = sys.argv[4] if len(sys.argv) > 4 else "0a2e3a"
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), tuple(int(u[i:i + 2], 16) for i in (0, 2, 4)))
