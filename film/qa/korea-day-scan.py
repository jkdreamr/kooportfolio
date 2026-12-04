"""korea-day scan: run from film/out as `python3 ../qa/korea-day-scan.py v16`. Reads <dir>/korea-day.mp4 and <dir>/seq."""
import sys, subprocess, numpy as np
from PIL import Image
d = sys.argv[1]; mp4 = f"{d}/korea-day.mp4"
sh = lambda c: subprocess.run(c, shell=True, capture_output=True, text=True)
print("ffprobe:", sh(f"ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_frames -of csv=p=0 {mp4}").stdout.strip())
r = sh(f"ffmpeg -i {mp4} -vf mpdecimate -f null - 2>&1 | grep -o 'frame= *[0-9]*' | tail -1"); print("mpdecimate frames kept:", r.stdout.strip())
r = sh(f"ffmpeg -v error -i {mp4} -vf \"select='gt(scene,0.12)',metadata=print:file=-\" -f null -"); 
fr = [l for l in r.stdout.splitlines()]; out = []
for a, b in zip(fr[::2], fr[1::2]): out.append(f"{round(float(a.split('pts_time:')[1]) * 30)} {b.split('=')[1]}")
print("scene scores > 0.12 (frame score):", out or "none")
raw = subprocess.run(f"ffmpeg -v error -i {mp4} -vf scale=320:180 -f rawvideo -pix_fmt rgb24 -", shell=True, capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, 180, 320, 3).astype(float); Y = F @ [0.2126, 0.7152, 0.0722]
m = Y.mean((1, 2)); dl = np.diff(m)
print("frame-mean luma steps > 4 (frame, delta):", [(i + 1, round(v, 1)) for i, v in enumerate(dl) if abs(v) > 4])
C = Y.reshape(len(Y), 18, 10, 32, 10).mean((2, 4))
aba = [(f, int(n)) for f in range(1, len(C) - 1) if (n := ((abs(C[f] - C[f - 1]) > 30) & (abs(C[f] - C[f + 1]) > 30) & (abs(C[f + 1] - C[f - 1]) < 8)).sum())]
print("A-B-A cells (320x180, 10 px cells; |f - f-1| > 30, |f - f+1| > 30, |f+1 - f-1| < 8) (frame, cells):", aba or "none")
full = subprocess.run(f"ffmpeg -v error -i {mp4} -frames:v 1 -vf scale=960:540:flags=area -f rawvideo -pix_fmt rgb24 -", shell=True, capture_output=True).stdout
I = np.frombuffer(full, np.uint8).reshape(540, 960, 3).astype(float)
print("frame 0: top row", I[0].mean(0).round(1), "bottom row", I[-1].mean(0).round(1), "luma", round(float((I @ [0.2126, 0.7152, 0.0722]).mean()), 1))
dev = abs(I - np.median(I, 1, keepdims=True)).sum(2) > 40; ys, xs = np.nonzero(dev)
if len(xs): print(f" jet bbox x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()} w% {100 * (xs.max() - xs.min() + 1) / 960:.1f} cx% {50 * (xs.min() + xs.max()) / 960:.1f} cy% {50 * (ys.min() + ys.max()) / 540:.1f}; tips tilt {np.degrees(np.arctan2(ys[xs.argmax()] - ys[xs.argmin()], xs.max() - xs.min())):.1f} deg (+ = right tip lower)")
