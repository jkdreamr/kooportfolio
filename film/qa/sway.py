#!/usr/bin/env python3
"""Measure side-to-side camera swing in rendered footage.
Decodes with FFmpeg to small grey frames, estimates the global horizontal image shift between consecutive
frames by phase correlation, and reports per shot: peak pan speed (% of frame width per second) and how many
times the pan direction reverses. A clean fly-through pans one way or not at all.
usage: sway.py video.mp4 [start end [label]]..."""
import subprocess, sys, numpy as np
W, H = 192, 108
def frames(path, ss, to):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(ss), "-to", str(to), "-i", path, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
def fps(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip().split("/")
    return float(r[0]) / float(r[1])
def shift(a, b):
    win = np.outer(np.hanning(H), np.hanning(W))
    A, B = np.fft.fft2(a * win), np.fft.fft2(b * win)
    R = A * np.conj(B); R /= np.abs(R) + 1e-6
    c = np.fft.ifft2(R).real
    y, x = np.unravel_index(np.argmax(c), c.shape)
    return (x if x < W / 2 else x - W), (y if y < H / 2 else y - H)
def measure(path, ss, to):
    f, r = frames(path, ss, to), fps(path)
    dx = np.array([shift(f[i], f[i + 1])[0] for i in range(len(f) - 1)], float)
    k = max(3, int(r / 6) | 1); sm = np.convolve(dx, np.ones(k) / k, "same")  # ~1/6 s smoothing
    pan = sm / W * 100 * r  # % of width per second, sign = direction
    sig = np.sign(np.where(np.abs(pan) < 8, 0, pan)); sig = sig[sig != 0]
    rev = int(np.sum(sig[1:] != sig[:-1])) if len(sig) > 1 else 0
    return dict(peak=float(np.max(np.abs(pan))) if len(pan) else 0, reversals=rev, seconds=len(f) / r)
if __name__ == "__main__":
    path, rest = sys.argv[1], sys.argv[2:]
    spans = [(float(rest[i]), float(rest[i + 1]), rest[i + 2]) for i in range(0, len(rest), 3)] or [(0, 1e6, "all")]
    for ss, to, label in spans:
        m = measure(path, ss, to)
        print(f"{label:6s} {m['seconds']:5.2f}s  peak pan {m['peak']:6.1f} %w/s  direction reversals {m['reversals']}")
