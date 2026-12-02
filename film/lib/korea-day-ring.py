"""korea-day delivery: film/out/v10/korea-day.mp4, 279 frames, 960x540, 30 fps, libx264 crf 12, yuv420p, no audio.

Run from film/out after the three renders listed at the top of film/lib/korea-day-paths.mjs.
Frames: j1 0..55, j2 0..125, j3 0..96, joined by straight cuts. Every frame is the render as it came out:
nothing is generated, blended, graded, dropped or repeated.
"""
import os, shutil, subprocess

src = [f"p_j1/f{i:06d}.png" for i in range(56)] + [f"p_j2/f{i:06d}.png" for i in range(126)] + [f"p_j3/f{i:06d}.png" for i in range(97)]
assert len(src) == 279
shutil.rmtree("v10/seq", ignore_errors=True)
os.makedirs("v10/seq")
for k, s in enumerate(src):
    shutil.copy(s, f"v10/seq/f{k:06d}.png")
subprocess.run("ffmpeg -v error -y -framerate 30 -i v10/seq/f%06d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf scale=out_color_matrix=bt709:out_range=tv v10/korea-day.mp4".split(), check=True)
