#!/usr/bin/env python3
"""Measure how the camera moves in footage (ours or a reference), numbers only.

Decodes with FFmpeg to small grey frames and fits, between consecutive frames, a 4-parameter global image motion
(shift x, shift y, scale, rotation) to per-block phase-correlation shifts with a robust fit. Per shot it reports:

  pan    % of frame width per second, + = camera heading right (picture slides left); median, peak (95th percentile), reversals
  tilt   % of frame height per second, + = camera heading up (picture slides down); median, peak, reversals
  zoom   % per second picture growth about the frame centre, + = push in / flying forward, - = pull back
  roll   degrees per second the picture turns, + = clockwise on screen; peak rate and total range over the shot
  near   speed of the fastest tenth of the picture (% of width per second): how hard the nearest scenery streams by
  ease   speed in the first and last 15% of the shot relative to the middle half -> constant / ease-in / ease-out
  type   coarse label from the dominant term (locked, push, pull, pan/track, tilt/crane, roll, whip, mixed)

A reversal is a run of at least 0.25 s one way followed by a run of at least 0.25 s the other way (both above --thr).
A clean fly-through holds one heading: 0 reversals in pan and tilt. Roll here is relative (how much the horizon
turns during the shot), not the absolute horizon angle. Orbit vs track and follow-behind cannot be told apart from
image motion alone; read those off stills.

usage: sway.py video [start end label]... [--json] [--profile SECONDS] [--times FILE] [--crop W:H:X:Y] [--thr 8]
  --profile S   also print the same numbers for every S-second window inside each span (for long takes)
  --times FILE  one source timestamp (s) per decoded frame, 'nan' for unknown; duplicates are dropped and
                start/end are then read in that clock (used for screen captures of a player)
"""
import json, subprocess, sys
import numpy as np

W, H, B, STEP = 320, 180, 64, 32

def fps(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip().strip(",").split("/")
    return float(r[0]) / float(r[1])

def frames(path, ss=None, to=None, crop=None):
    vf = (f"crop={crop}," if crop else "") + f"scale={W}:{H}:flags=area,format=gray"
    cmd = ["ffmpeg", "-v", "error"] + (["-ss", str(ss)] if ss is not None else []) + (["-to", str(to)] if to is not None else []) + ["-i", path, "-vf", vf, "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W)

def letterbox(f):
    """rows/cols that stay black for the whole span (trailer bars) -> (y0, y1, x0, x1) of the live picture"""
    m = f[:: max(1, len(f) // 60)].max(0)
    rows, cols = np.where(m.max(1) > 24)[0], np.where(m.max(0) > 24)[0]
    if len(rows) < H // 2 or len(cols) < W // 2: return 0, H, 0, W
    return rows[0], rows[-1] + 1, cols[0], cols[-1] + 1

def _peak(c):
    """sub-pixel peak of a correlation surface (wrapped), plus a 0..1 sharpness score"""
    h, w = c.shape
    y, x = np.unravel_index(np.argmax(c), c.shape)
    def sub(m, p, q):
        d = m - 2 * p + q
        return 0.0 if abs(d) < 1e-9 else float(np.clip(0.5 * (m - q) / d, -0.5, 0.5))
    dx = x + sub(c[y, (x - 1) % w], c[y, x], c[y, (x + 1) % w])
    dy = y + sub(c[(y - 1) % h, x], c[y, x], c[(y + 1) % h, x])
    return (dx if dx < w / 2 else dx - w), (dy if dy < h / 2 else dy - h), float(c[y, x])

def _pc(a, b, win):
    A, Bf = np.fft.rfft2((a - a.mean()) * win), np.fft.rfft2((b - b.mean()) * win)
    R = np.conj(A) * Bf
    R /= np.abs(R) + 1e-3
    return _peak(np.fft.irfft2(R, s=a.shape))  # displacement of picture content from a to b

_WIN = {}
def _win(h, w):
    if (h, w) not in _WIN: _WIN[(h, w)] = np.outer(np.hanning(h), np.hanning(w)).astype(np.float32)
    return _WIN[(h, w)]

def motion(a, b, box=(0, H, 0, W)):
    """content motion a->b as (u, v, scale-1, rotation rad, confidence, p90 block speed px). u,v in px of the analysis frame."""
    y0, y1, x0, x1 = box
    a, b = a[y0:y1, x0:x1].astype(np.float32), b[y0:y1, x0:x1].astype(np.float32)
    h, w = a.shape
    gx, gy, gc = _pc(a, b, _win(h, w))
    ix, iy = int(round(gx)), int(round(gy))
    P, U, Wt = [], [], []
    bw = _win(B, B)
    for by in range(0, h - B + 1, STEP):
        for bx in range(0, w - B + 1, STEP):
            ty, tx = by + iy, bx + ix
            if ty < 0 or tx < 0 or ty + B > h or tx + B > w: continue
            pa, pb = a[by:by + B, bx:bx + B], b[ty:ty + B, tx:tx + B]
            if pa.std() < 5 or pb.std() < 5: continue  # sky, black, fog
            dx, dy, c = _pc(pa, pb, bw)
            if abs(dx) > B * 0.4 or abs(dy) > B * 0.4: continue
            P.append((bx + B / 2 - w / 2, by + B / 2 - h / 2)); U.append((ix + dx, iy + dy)); Wt.append(c)
    if len(P) < 6: return gx, gy, 0.0, 0.0, (0.0 if len(P) < 3 else 0.15), float(np.hypot(gx, gy))
    P, U, Wt = np.array(P), np.array(U), np.array(Wt)
    n = len(P)
    M = np.zeros((2 * n, 4)); M[:n, 0] = 1; M[:n, 2] = P[:, 0]; M[:n, 3] = -P[:, 1]; M[n:, 1] = 1; M[n:, 2] = P[:, 1]; M[n:, 3] = P[:, 0]
    y = np.concatenate([U[:, 0], U[:, 1]])
    wt = np.concatenate([Wt, Wt])
    for _ in range(6):
        sw = np.sqrt(wt)
        p = np.linalg.lstsq(M * sw[:, None], y * sw, rcond=None)[0]
        r = y - M @ p
        e = np.hypot(r[:n], r[n:])
        s = max(0.35, 1.4826 * np.median(e))
        k = np.clip(1 - (e / (4.0 * s)) ** 2, 0, 1) ** 2  # Tukey
        wt = np.concatenate([Wt * k, Wt * k])
    inl = float(np.mean(e < 3 * s))
    return p[0], p[1], p[2], p[3], inl * min(1.0, n / 12), float(np.percentile(np.hypot(U[:, 0], U[:, 1]), 90))

def _smooth(x, t, half=1 / 12):
    out = np.empty_like(x)
    for i in range(len(x)):
        m = np.abs(t - t[i]) <= half
        out[i] = np.median(x[m]) if m.sum() >= 3 else x[i]
    k = np.ones(3) / 3
    return np.convolve(np.pad(out, 1, mode="edge"), k, "valid")

def _runs(x, t, thr, hold=0.25):
    """sustained runs of one heading: (sign, start, end) where |x| stays above thr for at least `hold` seconds"""
    s = np.sign(np.where(np.abs(x) < thr, 0, x)); out = []; i = 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and s[j + 1] == s[i]: j += 1
        if s[i] != 0 and t[j] - t[i] >= hold: out.append((int(s[i]), float(t[i]), float(t[j])))
        i = j + 1
    return out

def _reversals(x, t, thr):
    """heading reversals: a sustained run one way followed by a sustained run the other way; also the shortest gap between them"""
    r = _runs(x, t, thr)
    flips = [(b[1] + a[2]) / 2 for a, b in zip(r, r[1:]) if a[0] != b[0]]
    gap = float(np.min(np.diff(flips))) if len(flips) > 1 else None
    return len(flips), gap, flips

def track(f, t):
    """per-pair rates: dict of arrays (time, pan %w/s, tilt %h/s, zoom %/s, roll deg/s, conf, dt, near %w/s)"""
    box = letterbox(f)
    w, h = box[3] - box[2], box[1] - box[0]
    rows = []
    for i in range(len(f) - 1):
        dt = t[i + 1] - t[i]
        if not (0 < dt < 0.25): continue
        u, v, s, th, c, q = motion(f[i], f[i + 1], box)
        rows.append(((t[i] + t[i + 1]) / 2, -u / w * 100 / dt, v / h * 100 / dt, s * 100 / dt, np.degrees(th) / dt, c, dt, q / w * 100 / dt))
    a = np.array(rows) if rows else np.zeros((0, 8))
    return dict(t=a[:, 0], pan=a[:, 1], tilt=a[:, 2], zoom=a[:, 3], roll=a[:, 4], conf=a[:, 5], dt=a[:, 6], near=a[:, 7])

def summarize(m, thr=8.0):
    t = m["t"]
    if len(t) < 4: return dict(seconds=0.0, valid=0.0, type="unmeasured")
    ok = m["conf"] >= 0.5
    sm = {k: _smooth(m[k], t) for k in ("pan", "tilt", "zoom", "roll")}
    g = ok if ok.sum() >= 4 else np.ones(len(t), bool)
    pan, tilt, zoom, roll = (sm[k][g] for k in ("pan", "tilt", "zoom", "roll"))
    tt, dt = t[g], m["dt"][g]
    speed = np.sqrt(pan ** 2 + (tilt * 9 / 16) ** 2 + (zoom / 2) ** 2)  # % of width per second at the frame edge
    span = tt[-1] - tt[0] + 1e-9
    ph = (tt - tt[0]) / span
    mid = np.median(speed[(ph > 0.25) & (ph < 0.75)]) if ((ph > 0.25) & (ph < 0.75)).any() else np.median(speed)
    first = np.median(speed[ph <= 0.15]) if (ph <= 0.15).any() else mid
    last = np.median(speed[ph >= 0.85]) if (ph >= 0.85).any() else mid
    rin, rout = first / (mid + 1e-6), last / (mid + 1e-6)
    if mid < 3: ease = "still"
    else:
        ease = "+".join(x for x in ("ease-in" if rin < 0.6 else "starts fast" if rin > 1.6 else "", "ease-out" if rout < 0.6 else "ends fast" if rout > 1.6 else "") if x) or "constant"
    cum = np.cumsum(roll * dt)
    mp, mt, mz = np.median(pan), np.median(tilt), np.median(zoom)
    pk = float(np.percentile(np.abs(pan), 95))
    mr = np.median(roll)
    dom = {"pan": abs(mp), "tilt": abs(mt) * 9 / 16, "zoom": abs(mz) / 2, "roll": abs(np.radians(mr)) * 50}
    top = max(dom, key=dom.get)
    if pk > 150 or (1 - ok.mean() > 0.5 and np.median(np.abs(m["pan"])) > 60): typ = "whip"
    elif max(dom.values()) < 2.5 and pk < 10: typ = "locked"
    elif top == "zoom": typ = "push" if mz > 0 else "pull"
    elif top == "roll": typ = "roll " + ("cw" if mr > 0 else "ccw")
    elif top == "pan": typ = "pan/track " + ("right" if mp > 0 else "left")
    else: typ = "tilt/crane " + ("up" if mt > 0 else "down")
    second = sorted(dom.values())[-2]
    if typ not in ("whip", "locked") and second > 0.6 * max(dom.values()) and second > 2.5: typ += " (mixed)"
    return dict(seconds=float(t[-1] - t[0] + np.median(m["dt"])), valid=float(ok.mean()), type=typ,
                pan_med=float(mp), pan_peak=pk, pan_rev=_reversals(pan, tt, thr)[0], pan_rev_gap=_reversals(pan, tt, thr)[1],
                tilt_med=float(mt), tilt_peak=float(np.percentile(np.abs(tilt), 95)), tilt_rev=_reversals(tilt, tt, thr)[0],
                zoom_med=float(mz), zoom_peak=float(np.percentile(np.abs(zoom), 95)),
                roll_peak=float(np.percentile(np.abs(roll), 95)), roll_range=float(cum.max() - cum.min()), roll_net=float(cum[-1]),
                near_peak=float(np.percentile(m["near"][g], 90)), speed_mid=float(mid), ease=ease, ease_in=float(rin), ease_out=float(rout))

_CACHE = {}
def load(path, times=None, crop=None):
    key = (path, times, crop)
    if key not in _CACHE: _CACHE[key] = _load(path, times, crop)
    return _CACHE[key]

def _load(path, times=None, crop=None):
    f = frames(path, crop=crop)
    if times is None: return f, np.arange(len(f)) / fps(path)
    t = np.array([float(x) for x in open(times).read().split()])[: len(f)]
    keep = ~np.isnan(t)
    keep[1:] &= ~(np.diff(np.where(np.isnan(t), -1, t)) <= 0)  # drop repeats of the same source frame
    return f[: len(t)][keep], t[keep]

def measure(path, ss=0, to=1e9, times=None, crop=None, thr=8.0):
    f, t = load(path, times, crop)
    m = (t >= ss) & (t < to)
    return summarize(track(f[m], t[m]), thr)

def line(label, s):
    if s.get("type") in ("unmeasured",): return f"{label:8s} unmeasured"
    return (f"{label:8s} {s['seconds']:5.2f}s  {s['type']:26s} pan {s['pan_med']:+6.1f} med {s['pan_peak']:6.1f} peak %w/s rev {s['pan_rev']}  "
            f"tilt {s['tilt_med']:+6.1f} med {s['tilt_peak']:5.1f} peak %h/s rev {s['tilt_rev']}  zoom {s['zoom_med']:+6.1f} %/s  "
            f"roll {s['roll_peak']:4.1f} deg/s range {s['roll_range']:4.1f} deg  near {s['near_peak']:5.1f} %w/s  {s['ease']} (in {s['ease_in']:.2f} out {s['ease_out']:.2f})  valid {s['valid'] * 100:.0f}%")

if __name__ == "__main__":
    a = sys.argv[1:]
    opt = {}
    for k in ("--times", "--crop", "--thr", "--profile"):
        if k in a: i = a.index(k); opt[k[2:]] = a[i + 1]; del a[i:i + 2]
    as_json = "--json" in a
    if as_json: a.remove("--json")
    if not a: sys.exit(__doc__)
    path, rest = a[0], a[1:]
    spans = [(float(rest[i]), float(rest[i + 1]), rest[i + 2]) for i in range(0, len(rest), 3)] or [(0, 1e9, "all")]
    out = {}
    for ss, to, label in spans:
        s = measure(path, ss, to, opt.get("times"), opt.get("crop"), float(opt.get("thr", 8)))
        out[label] = s
        if not as_json: print(line(label, s))
        if "profile" in opt and not as_json:
            f, t = load(path, opt.get("times"), opt.get("crop"))
            a = max(ss, float(t[0])); step = float(opt["profile"])
            while a < min(to, float(t[-1])) - step / 2:
                print(line(f" {a:6.1f}", measure(path, a, a + step, opt.get("times"), opt.get("crop"), float(opt.get("thr", 8))))); a += step
    if as_json: print(json.dumps(out, indent=1))
