#!/usr/bin/env python3
"""Home 4K master: assemble the 670 frames from the chunks film/home4k.sh rendered, encode home_4k.mp4, compare every
frame (downscaled to 960x540) with the approved low-res frames, and scan the 4K frames (duplicates, neighbour-diff
spikes, luma steps, scene score). No post step other than assembly: the approved cut is plain chunk concatenation.
usage: home4k.py [chunk dir under film/out, default 4ks] [approved 960x540 frame dir, default film/out/v7/final]"""
import os, sys, shutil, subprocess, statistics, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.abspath(__file__))
V = R + "/out/" + (sys.argv[1] if len(sys.argv) > 1 else "4ks"); S = V + "/final"; O = V + "/deliver"
REF = sys.argv[2] if len(sys.argv) > 2 else R + "/out/v7/final"
CH = [(0, 47, "b0"), (48, 128, "e1"), (129, 208, "e2"), (209, 287, "e3"), (288, 655, "h2"), (656, 669, "b16e")]  # inclusive
N = 670; TH = 4.0
src = lambda f: next(f"{V}/{d}/f{f:06d}.png" for a, b, d in CH if a <= f <= b)
def one(f):
    im = Image.open(src(f)).convert("RGB"); size = im.size
    lo = np.asarray(im.resize((960, 540), Image.LANCZOS), dtype=np.int16)
    out = {"f": f, "size": size, "luma": float((lo @ np.array([0.2126, 0.7152, 0.0722])).mean())}
    p = f"{REF}/{f:05d}.png"
    if os.path.exists(p):
        d = np.abs(lo - np.asarray(Image.open(p).convert("RGB"), dtype=np.int16)); out["mad"] = float(d.mean())
        b = d.mean(2).reshape(9, 60, 16, 60).mean((1, 3)); out["worst_cell"] = [int(x) for x in np.unravel_index(b.argmax(), b.shape)] + [float(b.max())]
    return out, np.asarray(im.resize((240, 135)), dtype=np.int16)
if __name__ == "__main__":
    shutil.rmtree(S, ignore_errors=True); os.makedirs(S); os.makedirs(O, exist_ok=True)
    for f in range(N): assert os.path.exists(src(f)), f; os.symlink(src(f), f"{S}/{f:05d}.png")
    mp4 = O + "/home_4k.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", S + "/%05d.png",
        "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-an",
        "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "12", "-pix_fmt", "yuv420p",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
        "-movflags", "+faststart", mp4], check=True)
    with ProcessPoolExecutor() as ex: res = list(ex.map(one, range(N), chunksize=8))
    info = [r[0] for r in res]; sm = [r[1] for r in res]
    d = [float(np.abs(sm[i] - sm[i - 1]).mean()) for i in range(1, N)]
    dups = [i + 1 for i, v in enumerate(d) if v < 0.02]; spikes = []
    for i, v in enumerate(d):
        m = statistics.median(d[max(0, i - 7):i + 8])
        if m > 0 and v > 3.5 * m: spikes.append((i + 1, round(v, 2), round(m, 2)))
    lum = [x["luma"] for x in info]
    lsteps = [(i, round(lum[i] - lum[i - 1], 2)) for i in range(1, N) if abs(lum[i] - lum[i - 1]) > 3]
    sc = subprocess.run(["ffmpeg", "-loglevel", "info", "-i", mp4, "-vf", "select='gt(scene,0.25)',showinfo", "-f", "null", "-"], capture_output=True, text=True).stderr
    cuts = [int(round(float(l.split("pts_time:")[1].split()[0]) * 30)) for l in sc.splitlines() if "pts_time:" in l]
    probe = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
        "stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,color_range,color_space,color_transfer,color_primaries",
        "-of", "json", mp4], capture_output=True, text=True).stdout
    streams = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", mp4], capture_output=True, text=True).stdout.split()
    over = [{"frame": x["f"], "mad": round(x["mad"], 2), "worst_cell(row,col,mad)": x["worst_cell"]} for x in info if x.get("mad", 0) > TH]
    rep = {"mp4": json.loads(probe)["streams"][0], "streams": streams, "frame sizes": sorted({tuple(x["size"]) for x in info}), "chunks": CH,
        "dups(<0.02)": dups, "spikes(frame,diff,median)": spikes, "min neighbour diff": round(min(d), 2),
        "luma steps >3 (frame,delta)": lsteps, "luma min/max": [round(min(lum), 1), round(max(lum), 1)], "scene>0.25": cuts,
        "vs approved: frames compared": sum("mad" in x for x in info), "vs approved: mad mean/max": [round(float(np.mean([x["mad"] for x in info if "mad" in x])), 2), round(max(x.get("mad", 0) for x in info), 2)],
        "vs approved: frames over 4/255": len(over)}
    json.dump(rep, open(O + "/scan_4k.json", "w"), indent=1)
    json.dump({"threshold": TH, "per_frame_mad": [round(x.get("mad", -1), 2) for x in info], "over": over}, open(O + "/diff_vs_approved.json", "w"), indent=1)
    print(json.dumps(rep, indent=1)); print("over:", [(o["frame"], o["mad"]) for o in over])
