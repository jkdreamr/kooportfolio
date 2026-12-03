"""korea-day delivery: film/out/v17/korea-day.mp4, 279 frames, 960x540, 30 fps, libx264 crf 12, yuv420p, no audio.

Run from film/out after the two renders listed at the top of film/lib/korea-day-paths.mjs.
Frames: j1 0..55, j2 0..222, joined by one straight cut. Every frame is the render as it came out:
each is the linear-light average of 8 sub-frames over a 180-degree shutter (--subframes 8 --shutter 0.5); nothing else is generated, graded, dropped or repeated.
"""
import os, shutil, subprocess

src = [f"f_j1/f{i:06d}.png" for i in range(56)] + [f"f_j2/f{i:06d}.png" for i in range(223)]
assert len(src) == 279
shutil.rmtree("v17/seq", ignore_errors=True)
os.makedirs("v17/seq")
for k, s in enumerate(src):
    shutil.copy(s, f"v17/seq/f{k:06d}.png")
subprocess.run("ffmpeg -v error -y -framerate 30 -i v17/seq/f%06d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf scale=out_color_matrix=bt709:out_range=tv v17/korea-day.mp4".split(), check=True)
