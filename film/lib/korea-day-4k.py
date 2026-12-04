"""korea-day 4K master: film/out/k4/korea-day-4k.mp4, 279 frames, 3840x2160, 30 fps. See film/4K_korea-day.md.

Run from film/out after the two 4K renders (k4/f_j1, k4/f_j2) and any retakes (k4/rr_*), with the approved
960x540 frames in v18/seq. Frames: j1 0..55, j2 0..222, one straight cut at 55/56, exactly as the low-res ring.
Only post step: film frames 56..60 are each taken from whichever 4K take (main or retake) is closest to the approved
frame, because the jet strobes and wing vapour in the wing wipe are not seeded. Nothing is upscaled, graded or patched.
"""
import glob, os, shutil, subprocess, sys
import numpy as np
from PIL import Image

REF = sys.argv[1] if len(sys.argv) > 1 else "v18/seq"
small = lambda p: np.asarray(Image.open(p).convert("RGB").resize((960, 540), Image.BOX)).astype(float)
src = [f"k4/f_j1/f{i:06d}.png" for i in range(56)] + [f"k4/f_j2/f{i:06d}.png" for i in range(223)]
assert len(src) == 279 and all(os.path.exists(s) for s in src)
takes = ["k4/f_j2"] + sorted(glob.glob("k4/rr_*[0-9]"), key=lambda d: int(d.split("_")[-1]))
picks = []
for k in range(56, 61):
    ref = np.asarray(Image.open(f"{REF}/f{k:06d}.png").convert("RGB")).astype(float)
    score = [(float(np.abs(small(f"{d}/f{k - 56:06d}.png") - ref).mean()), n, d) for n, d in enumerate(takes) if os.path.exists(f"{d}/f{k - 56:06d}.png")]
    best = min(score)
    stay = [s for s in score if picks and s[2] == last and s[0] < best[0] + 0.1]  # keep the previous frame's take when it is as close
    best = stay[0] if stay else best
    last = best[2]
    src[k] = f"{best[2]}/f{k - 56:06d}.png"
    picks.append(f"frame {k}: {best[2]} ({best[0]:.2f}/255 from approved)")
shutil.rmtree("k4/seq", ignore_errors=True)
os.makedirs("k4/seq")
for k, s in enumerate(src):
    os.link(s, f"k4/seq/f{k:06d}.png")
open("k4/takes.txt", "w").write("\n".join(picks) + "\n")
print("\n".join(picks))
subprocess.run("ffmpeg -v error -y -framerate 30 -i k4/seq/f%06d.png -c:v libx264 -profile:v high -preset slow -crf 12 -pix_fmt yuv420p -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf scale=out_color_matrix=bt709:out_range=tv -movflags +faststart k4/korea-day-4k.mp4".split(), check=True)
