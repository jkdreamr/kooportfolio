#!/usr/bin/env python3
"""Assemble film/out/v3/home.mp4 for the ring chain cut (film/RINGS.md): 670 frames, 960x540, 30 fps, crf 12, yuv420p, no audio.
Pieces: fall (h1), descent onto the red cloth banner (h2), street run from behind the cloth into the hanging gold disc (rs),
boiler-disc pull-back (ra2), train ride (h5, h6 mounts, then h6s: roof mount into chimney steam), out of the steam and in on
the wheel hub (rb). Flat film-only colours come out of the engine's output grade shifted: gold (220,187,51) is set to exactly
#E0B030; the cloth (198,51,44) is left as rendered, identical on both sides of its join. The last 2 frames are forced to the
full-frame OUT colour. Each piece is (folder, first frame, count, gold)."""
import os, subprocess, sys
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(R, "out")
PIECES = [("pv/h1", 0, 112, 0), ("v5/h2", 0, 112, 0), ("v5/rs", 61, 95, 1), ("v3/ra2", 0, 56, 1), ("pv/h5", 0, 112, 0), ("pv/h6", 0, 56, 0), ("v5/h6s", 56, 24, 0), ("v5/h6f", 80, 3, 0), ("v5/rb0", 0, 1, 0), ("v4/rb", 1, 97, 1)]
GOLD_IN, GOLD = np.array([220, 187, 51]), np.array([224, 176, 48], np.uint8)
seq = os.path.join(O, "v3", "seq"); os.makedirs(seq, exist_ok=True)
for f in os.listdir(seq): os.remove(os.path.join(seq, f))
n = 0
for d, first, cnt, gold in PIECES:
    print(d, "starts at film frame", n)
    for i in range(first, first + cnt):
        a = np.array(Image.open(os.path.join(O, d, "f%06d.png" % i)).convert("RGB"))
        if gold:
            m = (np.abs(a.astype(int) - GOLD_IN).max(axis=2) <= 4); a[m] = GOLD
        Image.fromarray(a).save(os.path.join(seq, "%06d.png" % n)); n += 1
while n < 670:  # the run and the steam roof are 1 frame shorter each (shorter covers): pad the flat OUT gold
    Image.fromarray(np.broadcast_to(GOLD, (540, 960, 3)).copy()).save(os.path.join(seq, "%06d.png" % n)); n += 1
assert n == 670, n
for k in (668, 669):
    a = np.array(Image.open(os.path.join(seq, "%06d.png" % k))); print("frame", k, "gold share before forcing %.3f" % (np.abs(a.astype(int) - GOLD).max(axis=2) <= 2).mean())
    Image.fromarray(np.broadcast_to(GOLD, (540, 960, 3)).copy()).save(os.path.join(seq, "%06d.png" % k))
out = os.path.join(O, "v3", "home.mp4")
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", os.path.join(seq, "%06d.png"), "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", "-r", "30", out])
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", os.path.join(seq, "%06d.png"), "-vf", "select='not(mod(n\\,10))',scale=320:-1,tile=10x7", "-frames:v", "1", os.path.join(O, "v3", "home_sheet.png")])
print(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,r_frame_rate,nb_frames", "-of", "csv=p=0", out]).decode().strip())
