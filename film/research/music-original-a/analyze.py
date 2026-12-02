#!/usr/bin/env python3
"""Objective checks on the render: loudness, true peak, per-section and per-stem levels,
stem-sum null test, low-end mono compatibility, spectral balance."""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
here = os.path.dirname(os.path.abspath(__file__))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "out")
bm = json.load(open(os.path.join(here, "beatmap.json")))
m, sr = sf.read(os.path.join(out, "koo_lane_a_master.wav"))
names = ["drums", "bass", "harmony", "lead", "fx", "world"]
st = {k: sf.read(os.path.join(out, f"koo_lane_a_stem_{k}.wav"))[0] for k in names}
meter = pyln.Meter(sr)
print("duration %.3f s  sr %d" % (len(m) / sr, sr))
print("integrated LUFS (pyloudnorm): %.2f" % meter.integrated_loudness(m))
r = subprocess.run(["ffmpeg", "-nostats", "-i", os.path.join(out, "koo_lane_a_master.wav"), "-filter_complex", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
print(r[r.rfind("Summary"):].strip())
print("sample peak dBFS: %.2f   clipped samples: %d" % (20 * np.log10(np.abs(m).max()), int((np.abs(m) >= 0.9999).sum())))
null = m - sum(st.values())
print("stem-sum null residual peak dBFS: %.1f" % (20 * np.log10(np.abs(null).max() + 1e-12)))
def rms(x): return 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
print("\nsection            start   LUFS  " + "  ".join("%7s" % n for n in names))
for s in bm["sections"]:
    a, b = int(s["start"] * sr), int(s["end"] * sr)
    seg = m[a:b]
    l = meter.integrated_loudness(seg) if len(seg) > sr else float("nan")
    print("%-24s %6.2f %6.1f  " % (s["name"], s["start"], l) + "  ".join("%7.1f" % rms(st[n][a:b]) for n in names))
# low-end mono compatibility
sos = signal.butter(4, 150, "low", fs=sr, output="sos")
lo = signal.sosfilt(sos, m, axis=0)
mid, side = lo.sum(axis=1) / 2, (lo[:, 0] - lo[:, 1]) / 2
print("\n<150 Hz: side/mid energy %.1f dB, L/R correlation %.4f" % (rms(side) - rms(mid), np.corrcoef(lo[:, 0], lo[:, 1])[0, 1]))
print("full band L/R correlation %.3f; mono fold-down loss %.2f dB" % (np.corrcoef(m[:, 0], m[:, 1])[0, 1], rms(m.mean(axis=1)) - rms(m)))
# spectral balance of the climax (octave bands)
a, b = int(62.2 * sr), int(96 * sr)
f, p = signal.welch(m[a:b].mean(axis=1), sr, nperseg=8192)
print("\nclimax octave-band levels (dB rel. 1 kHz band):")
bands = [(31, 63), (63, 125), (125, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
lv = [10 * np.log10(p[(f >= lo_) & (f < hi_)].sum()) for lo_, hi_ in bands]
print("  ".join("%d-%d:%+.1f" % (lo_, hi_, v - lv[5]) for (lo_, hi_), v in zip(bands, lv)))
