#!/usr/bin/env python3
"""Home finishing pass: assemble the 670 delivered frames from the blurred chunk renders, write home.mp4, the 5-step
sheets, join strips and the scan (duplicates, neighbour diff > 3.5x local median, scene score > 0.25, last-frame RGB)."""
import os, shutil, subprocess, statistics, json
import numpy as np
from PIL import Image, ImageDraw
R = os.path.dirname(os.path.abspath(__file__)); V = R + "/out/v7"; S = V + "/final"; O = V + "/deliver"
CH = [(0, 47, "b0"), (48, 128, "e1"), (129, 208, "e2"), (209, 287, "e3"), (288, 503, "c2"), (504, 655, "b1"), (656, 669, "b16e")]  # inclusive ranges
src = lambda f: next(f"{V}/{d}/f{f:06d}.png" for a, b, d in CH if a <= f <= b)
shutil.rmtree(S, ignore_errors=True); os.makedirs(S); os.makedirs(O, exist_ok=True)
for f in range(670): assert os.path.exists(src(f)), f; os.symlink(src(f), f"{S}/{f:05d}.png")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-movflags", "+faststart", O + "/home.mp4"], check=True)
def sheet(fs, out, W=320, H=180, cols=8):
    rows = (len(fs) + cols - 1) // cols; im = Image.new("RGB", (W * cols, H * rows))
    for i, f in enumerate(fs):
        t = Image.open(src(f)).resize((W, H)); ImageDraw.Draw(t).text((4, 4), str(f), fill="yellow"); im.paste(t, ((i % cols) * W, (i // cols) * H))
    im.save(out, quality=88)
fs = list(range(0, 670, 5)); sheet(fs[:67], O + "/sheet5_000-330.jpg"); sheet(fs[67:], O + "/sheet5_335-665.jpg")
for j in (48, 129, 209, 288, 504, 656): sheet(list(range(j - 6, j + 6)), O + f"/join_{j}.jpg", cols=6)
sheet(list(range(658, 670)), O + "/last12.jpg", cols=6)
shutil.copy(src(0), O + "/first_000.png"); shutil.copy(src(669), O + "/last_669.png")
prev = None; d = []
for f in range(670):
    im = np.asarray(Image.open(src(f)).convert("RGB").resize((240, 135)), dtype=np.int16)
    if prev is not None: d.append(float(np.abs(im - prev).mean()))
    prev = im
dups = [i + 1 for i, v in enumerate(d) if v < 0.02]; spikes = []
for i, v in enumerate(d):
    m = statistics.median(d[max(0, i - 7):i + 8])
    if m > 0 and v > 3.5 * m: spikes.append((i + 1, round(v, 2), round(m, 2)))
sc = subprocess.run(["ffmpeg", "-loglevel", "info", "-i", O + "/home.mp4", "-vf", "select='gt(scene,0.25)',showinfo", "-f", "null", "-"], capture_output=True, text=True).stderr
cuts = [int(round(float(l.split("pts_time:")[1].split()[0]) * 30)) for l in sc.splitlines() if "pts_time:" in l]
n = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames,width,height,r_frame_rate", "-of", "csv=p=0", O + "/home.mp4"], capture_output=True, text=True).stdout.strip()
rep = {"mp4 (w,h,fps,frames)": n, "chunks": CH, "dups": dups, "spikes(frame,diff,median)": spikes, "min diff": round(min(d), 2), "scene>0.25": cuts, "tail": []}
for f in range(664, 670):
    a = np.asarray(Image.open(src(f)).convert("RGB"), dtype=np.float32); rep["tail"].append({"frame": f, "meanRGB": [round(float(x), 1) for x in a.reshape(-1, 3).mean(0)], "std": [round(float(x), 1) for x in a.reshape(-1, 3).std(0)], "bright(>90) fraction": round(float((a.mean(2) > 90).mean()), 4)})
json.dump(rep, open(O + "/scan.json", "w"), indent=1); print(json.dumps(rep, indent=1))
