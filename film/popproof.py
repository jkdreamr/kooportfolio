#!/usr/bin/env python3
"""Home opening: film bars 0-10 = 558 frames at 30 fps, ONE shot (film/shots/ja.mjs), one render run. No cuts, blends
or retime. Also writes h0.mp4 = the first 223 frames (plate under the page rip). Usage: popproof.py [frame dir]."""
import glob, os, subprocess, shutil, sys
R = os.path.dirname(os.path.abspath(__file__)); V = sys.argv[1] if len(sys.argv) > 1 else R + "/out/v7/j3"; O = R + "/out/v3"; S = R + "/out/v7/seq"
a = sorted(glob.glob(V + "/*.png"))
assert len(a) == 558, len(a)
shutil.rmtree(S, ignore_errors=True); os.makedirs(S); os.makedirs(O, exist_ok=True)
for i, f in enumerate(a): os.symlink(os.path.abspath(f), f"{S}/{i:05d}.png")
enc = ["-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png", *enc, O + "/popup_proof.mp4"], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png", "-frames:v", "223", *enc, O + "/h0.mp4"], check=True)
print("wrote", O + "/popup_proof.mp4", len(a), "frames; h0.mp4 223 frames")
