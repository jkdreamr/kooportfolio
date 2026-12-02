#!/usr/bin/env python3
"""Render 'Koo (Lane A)': master WAV (48 kHz / 24 bit), MP3, six stems, spectrogram, beatmap.json.
Usage: python3 render.py [outdir]   (default ./out, which is git-ignored)"""
import json
import os
import subprocess
import sys
import time
import numpy as np
import soundfile as sf
from kootrack import score, mix
from kootrack.dsp import SR

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(out, exist_ok=True)
t0 = time.time()
S = score.compose()
print("composed", round(time.time() - t0, 1), "s;", len(S.tr), "tracks")
stems = mix.build(S)
m, mstems, info = mix.master(stems)
print("mastered", round(time.time() - t0, 1), "s", info)
rng = np.random.default_rng(1)
dither = (rng.random(m.shape) - rng.random(m.shape)) / 2 ** 23
sf.write(os.path.join(out, "koo_lane_a_master.wav"), m + dither, SR, subtype="PCM_24")
for k, v in mstems.items():
    sf.write(os.path.join(out, f"koo_lane_a_stem_{k}.wav"), v, SR, subtype="PCM_24")
here = os.path.dirname(os.path.abspath(__file__))
bm = mix.beatmap(S)
bm["master_info"] = info
json.dump(bm, open(os.path.join(here, "beatmap.json"), "w"), indent=1)
w = os.path.join(out, "koo_lane_a_master.wav")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-codec:a", "libmp3lame", "-b:a", "320k", os.path.join(out, "koo_lane_a_master.mp3")], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-lavfi",
                "showspectrumpic=s=1800x700:legend=1:scale=log:fscale=log:start=20:stop=20000", os.path.join(out, "koo_lane_a_spectrogram.png")], check=True)
print("done", round(time.time() - t0, 1), "s ->", out)
