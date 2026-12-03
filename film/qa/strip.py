#!/usr/bin/env python3
# strip.py <frames dir> <out dir> <cut> [<cut> ...] : 8 frames before and 8 after each cut at 320 px, frame number burnt in
import sys
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
for c in map(int, sys.argv[3:]):
    S = Image.new("RGB", (320 * 8, 180 * 2))
    for k in range(16):
        f = c - 8 + k; im = Image.open(f"{d}/f{f:06d}.png").convert("RGB").resize((320, 180), Image.LANCZOS)
        ImageDraw.Draw(im).text((4, 2), str(f), fill=(255, 255, 0)); S.paste(im, (320 * (k % 8), 180 * (k // 8)))
    S.save(f"{out}/join_{c}.png")
