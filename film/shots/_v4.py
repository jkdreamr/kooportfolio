#!/usr/bin/env python3
"""Reveal v4 (no ring chain): film/out/v3/reveal.mp4 (391 f, 960x540, 30 fps) from the 30-fps preview frames.
Straight cuts: w1 56 (writing room, typed sheet), r3a 28 (Beat Lab pads), r1 56 (Cognition), g1 42 (Go plumb drop),
e1 209 (keyhole pull back to three islands). No grades, no inserted frames. From e1 frame 150 the Stanford and Korea
islands (separate passes of the same camera) are laid over the Home pass through a difference matte against their
own sky-only pass."""
import glob, os, subprocess, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
OUT = os.path.join(os.path.dirname(__file__), "..", "out")
parts = [("w1", 0, 56), ("r3a", 0, 28), ("r1", 0, 56), ("g1", 0, 42), ("e1", 0, 209)]
tmp = f"{OUT}/v4tmp"; os.makedirs(tmp, exist_ok=True); os.makedirs(f"{OUT}/v3", exist_ok=True)
for f in glob.glob(f"{tmp}/*.png"): os.remove(f)
load = lambda p: np.asarray(Image.open(p).convert("RGB")).astype(float)
i = 0; cuts = []
for sid, a, b in parts:
    cuts.append(i)
    for k in range(a, b):
        p = f"{OUT}/{sid}_960x540_30/f{k:06d}.png"; assert os.path.exists(p), p
        im = load(p)
        if sid == "e1" and k >= 153:  # the passes start at 150; their first frames are still loading
            for w in ("stanford", "korea"):
                A, B = (f"{OUT}/e1_{w}{m}_960x540_30/f{k:06d}.png" for m in ("", "_m"))
                if not (os.path.exists(A) and os.path.exists(B)): continue
                A, B = load(A), load(B)
                al = np.clip((np.abs(A - B).max(axis=2) - 5) / 8, 0, 1)
                # keep the island only (the largest region, once it is big or entering at the frame edge, and what
                # touches it); the pass's own clouds elsewhere in the sky are dropped
                lab, n = ndimage.label(al > 0.5)
                if not n: continue
                sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); big = lab == (1 + int(np.argmax(sz)))
                edge = big[0].any() or big[-1].any() or big[:, 0].any() or big[:, -1].any()
                if sz.max() < 8000 and not edge: continue
                near = ndimage.binary_dilation(big, iterations=14)
                keep = np.isin(lab, np.unique(lab[near & (lab > 0)]))
                al = al * keep
                al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))).astype(float)[..., None] / 255
                im = im * (1 - al) + A * al
        Image.fromarray(im.round().astype(np.uint8)).save(f"{tmp}/{i:06d}.png"); i += 1
assert i == 391, i
print("cuts at", cuts)
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", f"{OUT}/v3/reveal.mp4"])
