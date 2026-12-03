# contact sheet: python3 film/sheet.py <dir> <out.png> <from> <to> <step> [cols] [width] [labelmul]
import sys, glob, os
from PIL import Image, ImageDraw
d, out, a, b, st = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
cols = int(sys.argv[6]) if len(sys.argv) > 6 else 4; w = int(sys.argv[7]) if len(sys.argv) > 7 else 480; mul = int(sys.argv[8]) if len(sys.argv) > 8 else 1
fs = [f for f in range(a, b + 1, st) if os.path.exists(f"{d}/f{f:06d}.png")]
h = w * 540 // 960; rows = (len(fs) + cols - 1) // cols
S = Image.new("RGB", (cols * w, rows * h))
for i, f in enumerate(fs):
    im = Image.open(f"{d}/f{f:06d}.png").convert("RGB").resize((w, h), Image.LANCZOS)
    ImageDraw.Draw(im).text((4, 2), str(f * mul), fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(out)
