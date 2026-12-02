#!/usr/bin/env python3
"""Pop-up proof: film bars 0-10 = 558 frames at 30 fps. pa (335) + straight cut + pb (223). No blends, no retime.
Also writes h0.mp4 = the first 223 frames (plate under the page rip). Run after rendering pa and pb into film/out/v7."""
import glob, os, subprocess, shutil
R = os.path.dirname(os.path.abspath(__file__)); V = R + "/out/v7"; O = R + "/out/v3"; S = V + "/seq"
a = sorted(glob.glob(V + "/pa/f*.png"))[:335]; b = sorted(glob.glob(V + "/pb/f*.png"))[:223]
assert len(a) == 335 and len(b) == 223, (len(a), len(b))
shutil.rmtree(S, ignore_errors=True); os.makedirs(S); os.makedirs(O, exist_ok=True)
for i, f in enumerate(a + b): os.symlink(f, f"{S}/{i:05d}.png")
enc = ["-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png", *enc, O + "/popup_proof.mp4"], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png", "-frames:v", "223", *enc, O + "/h0.mp4"], check=True)
print("wrote", O + "/popup_proof.mp4", len(a + b), "frames; h0.mp4 223 frames")
