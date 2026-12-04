#!/usr/bin/env python3
"""card2.py CLOSEDIR PAGEA PAGEB PAGEDOT META SPRDIR [HEAL=111]: paper_close end card, frames HEAL..278 written into CLOSEDIR.
The base is the real landing page, rasterised by the site (film/shots/rip.mjs FILM_CARD): PAGEA = page with the nav and
the heading's full stop hidden, PAGEB = the same with the tagline and domain lines drawn, PAGEDOT = PAGEA with the typeset full stop (only read to find where it sits); META = meta.json with their
boxes (CSS px). SPRDIR = black/white key pairs of the real models (film/shots/local/spr.mjs): home, hoover, gate, namsan,
train, plane. Everything is placed in page space ("base" = 960x540 units) and seen through one camera that pushes in
without stopping. All motion is evaluated at sub-frame times and averaged in linear light (SUB sub-frames over a 0.5
shutter), matching the harness's --subframes blur; anything that switches does so on a whole frame.
Beats (HEAL = 111): 125 Home pops up, 139 Hoover Tower, 153 Seoul gate and N Seoul Tower, 167-237 the train crosses left
to right and the tagline is uncovered behind its last coach, 237 the plane glides in right to left and the domain is
uncovered behind its shadow, 251 the plane is swapped for a paper dart that lands and unfolds flat into the page,
265 the golf ball rolls in and stops as the heading's full stop.
FILM-ONLY drawing: shadows, steam puffs, the paper dart, the ball (a plain white sphere, as the site's is), a slight
vignette and a slow shade across the paper."""
import sys, json, math, numpy as np, cv2
cd, pa, pb, pdot, mt, sd = sys.argv[1:7]; H0 = int(sys.argv[7]) if len(sys.argv) > 7 else 111; N = 279
SUB = int(__import__("os").environ.get("SUB", 16)); SH = 0.5; F0, F1 = int(__import__("os").environ.get("F0", H0)), int(__import__("os").environ.get("F1", N))
ld = lambda p: cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
lin = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).astype(np.float32)
enc = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)
A, B = ld(pa), ld(pb); PH, PW = A.shape[:2]; K = PW / 960  # page pixels per base unit
c = json.load(open(mt))[0]["card"]; cs = 960 / c["vw"]; bx = lambda b: [v * cs for v in b]
h1, line, dom = bx(c["h1"]), bx(c["line"]), bx(c["domain"])
_ys, _xs = np.where(np.abs(ld(pdot) - A).max(2) > 0.25); dot = [_xs.min() / K, _ys.min() / K, (_xs.max() + 1) / K, (_ys.max() + 1) / K]; chars = [bx(b) for b in c["chars"]]
BASE = line[3] - 3.0  # the baseline everything stands on: just under the tagline's letters
paper = A[int(20 * K):int(60 * K), int(40 * K):int(200 * K)].reshape(-1, 3).mean(0)

def sprite(i, crop=None, flip=False, rot=0, sd=sd, water=True):
    b, w = lin(ld(f"{sd}/f{2 * i:06d}.png")), lin(ld(f"{sd}/f{2 * i + 1:06d}.png"))
    b0, w0 = np.median(b[:40].reshape(-1, 3), 0), np.median(w[:40].reshape(-1, 3), 0)  # the keys are graded: empty is not 0 / 1
    a = 1 - np.clip(((w - b) / (w0 - b0)).mean(2), 0, 1); a[a < 0.04] = 0
    c0 = enc(np.clip((b - b0 * (1 - a[..., None])) / np.maximum(a[..., None], 1e-3), 0, 1)); a[(c0[..., 2] - c0[..., 0] > 0.06) & (c0.mean(2) > 0.6) & water] = 0  # falling water / spray is not part of the cut-out
    if crop: m = np.zeros_like(a); h_, w_ = a.shape; m[int(crop[1] * h_):int(crop[3] * h_), int(crop[0] * w_):int(crop[2] * w_)] = 1; a *= m
    n_, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.3).astype(np.uint8), connectivity=8)  # drop specks (birds, spray, a far plane)
    big = st[1:, cv2.CC_STAT_AREA].max(); keep = np.isin(lab, [j for j in range(1, n_) if st[j, cv2.CC_STAT_AREA] >= 0.03 * big])
    a = a * cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8))
    ys, xs = np.where(a > 0.3); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    col = enc(np.clip((b - b0 * (1 - a[..., None])) / np.maximum(a[..., None], 1e-3), 0, 1))
    rgba = np.dstack([col, a]).astype(np.float32)[y0:y1, x0:x1]
    if flip: rgba = rgba[:, ::-1]
    if rot: rgba = np.rot90(rgba, rot)
    return np.ascontiguousarray(rgba)
def fit(s, w=None, h=None):  # resize to base width w (or height h), in page pixels
    f = (w * K / s.shape[1]) if w else (h * K / s.shape[0]); return cv2.resize(s, (max(1, round(s.shape[1] * f)), max(1, round(s.shape[0] * f))), interpolation=cv2.INTER_AREA)
E = __import__("os").environ
ID = {k: i for i, k in enumerate(json.loads(E.get("SPRIDS", '["home","gate","namsan","hoover0","hoover90","hoover180","hoover270","train90_0.1","train270_0.1","train90_0.3","train270_0.3","plane0","plane90","plane180","plane270"]')))}
POPS = [  # sprite, crop (fractions of the key frame), centre x (base), width or height (base), beat
    ("home", (0.26, 0.3, 0.75, 0.725), 178, dict(w=104), H0 + 14), (E.get("HOOVER", "hoover0"), (0.32, 0.2, 0.68, 0.88), 262, dict(h=80), H0 + 28),
    ("gate", None, 700, dict(w=80), H0 + 42), ("namsan", None, 782, dict(h=84), H0 + 42)]
pops = [(fit(sprite(ID[n], cr), **kw), x, b) for n, cr, x, kw, b in POPS]
train = fit(sprite(ID[E.get("TRAIN", "train90_0.1")], flip=bool(int(E.get("TFLIP", 0)))), h=float(E.get("TRAINH", 26))); TL = train.shape[1] / K
plane = fit(sprite(ID[E.get("PLANE", "plane90")], flip=bool(int(E.get("PFLIP", 0))), rot=int(E.get("PROT", 0))), w=70)
ballspr = None
if E.get("DUMP"):
    for n_, s_ in [(p_[0], q_[0]) for p_, q_ in zip(POPS, pops)] + [("train", train), ("plane", plane)]: cv2.imwrite(f"{E['DUMP']}/{n_}.png", cv2.cvtColor((np.dstack([s_[..., :3] * s_[..., 3:] + 0.5 * (1 - s_[..., 3:])]) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
def over(img, rgba, x, y, sy=1.0, op=1.0):  # paste rgba with its bottom-left at base (x, y), squashed to sy of its height
    h, w = rgba.shape[:2]; hh = max(1, int(round(h * sy)))
    if hh != h: rgba = cv2.resize(rgba, (w, hh), interpolation=cv2.INTER_AREA)
    px, py = x * K, y * K - hh; ix, iy = math.floor(px), math.floor(py)
    M = np.float32([[1, 0, px - ix], [0, 1, py - iy]]); r = cv2.warpAffine(rgba, M, (w + 1, hh + 1), flags=cv2.INTER_LINEAR)
    X0, Y0, X1, Y1 = max(0, ix), max(0, iy), min(PW, ix + w + 1), min(PH, iy + hh + 1)
    if X1 <= X0 or Y1 <= Y0: return
    r = r[Y0 - iy:Y1 - iy, X0 - ix:X1 - ix]; a = r[..., 3:4] * op; img[Y0:Y1, X0:X1] = img[Y0:Y1, X0:X1] * (1 - a) + r[..., :3] * a
def shadow(img, rgba, x, y, sy, drift, op=0.26):  # the cut-out's shadow lying on the paper, falling down-right from its foot
    h, w = rgba.shape[:2]; a = rgba[..., 3]; L = 0.42 * sy; sh = 0.55 + drift; hh = int(h * L) + 2; ww = w + int(h * L * sh) + 8
    M = np.float32([[1, -sh * L, 4 + (h - 1) * sh * L - 0 * w], [0, -L, (h - 1) * L]]); M[0, 2] = 4 + sh * L * (h - 1) - sh * L * (h - 1) ; M = np.float32([[1, sh * L * -1, 4 + sh * L * (h - 1)], [0, -L, L * (h - 1)]])
    s = cv2.warpAffine(a, M, (ww, hh), flags=cv2.INTER_LINEAR); s = cv2.GaussianBlur(s, (0, 0), 1.6 * K)
    px, py = int(x * K) - 4, int(y * K); X1, Y1 = min(PW, px + ww), min(PH, py + hh)
    if px < 0 or X1 <= px or Y1 <= py: return
    img[py:Y1, px:X1] *= (1 - op * s[:Y1 - py, :X1 - px])[..., None]
def blob(img, x, y, r, col, op, soft=0.5):  # soft disc at base (x, y), radius r
    R = int((r * (1 + soft) + 2) * K); X, Y = int(x * K), int(y * K); X0, Y0, X1, Y1 = max(0, X - R), max(0, Y - R), min(PW, X + R), min(PH, Y + R)
    if X1 <= X0 or Y1 <= Y0: return
    yy, xx = np.mgrid[Y0:Y1, X0:X1]; d = np.hypot(xx - x * K, yy - y * K) / K; a = (np.clip((r * (1 + soft) - d) / max(1e-3, 2 * r * soft), 0, 1) * op)[..., None]
    img[Y0:Y1, X0:X1] = img[Y0:Y1, X0:X1] * (1 - a) + np.float32(col) * a
def poly(img, pts, col, op):
    P = (np.float32(pts) * K * 8).astype(np.int32); x0, y0 = P.min(0) // 8 - 2; x1, y1 = P.max(0) // 8 + 3; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(PW, x1), min(PH, y1)
    if x1 <= x0 or y1 <= y0: return
    m = np.zeros((y1 - y0, x1 - x0), np.float32); cv2.fillPoly(m, [P - np.int32([x0 * 8, y0 * 8])], 1.0, lineType=cv2.LINE_AA, shift=3); a = (m * op)[..., None]
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + np.float32(col) * a
def seg(img, p, q, col, op, wd=1.2):
    d = np.float32(q) - np.float32(p); n = np.float32([-d[1], d[0]]) / max(1e-6, np.hypot(*d)) * wd / 2 / K * 2; poly(img, [p - n, q - n, q + n, p + n], col, op)

ease = lambda u: (lambda v: v * v * (3 - 2 * v))(min(1.0, max(0.0, u)))
def cam(tau):  # base -> output: zoom about a centre that sinks from the frame centre to the card's middle, ~1 degree settle
    g = lambda x: x - 14 * (1 - math.exp(-x / 14)); u = g(tau) / g(N - 1 - H0 + 0.5); z = 1 + 0.34 * u; th = math.radians(-0.8) * ease(tau / 150)
    cx, cy = 480, 270 - 22 * u; co, si = math.cos(th) * z, math.sin(th) * z
    return OS * np.float32([[co / K, -si / K, 480 - co * cx + si * cy], [si / K, co / K, 270 - si * cx - co * cy]]), z, u
spring = lambda k: 1 - 0.85 * math.exp(-k / 4.5) * math.cos(0.8 * k)
T_IN, T_OUT = H0 + 56, H0 + 126; P_IN, P_SWAP = H0 + 126, H0 + 140; B_IN = H0 + 154
dx, dy = (dot[0] + dot[2]) / 2, (dot[1] + dot[3]) / 2; br = (dot[2] - dot[0]) / 2 * 1.5; ball_y = dot[3] - br
ballspr = fit(sprite(0, sd=E["BALLDIR"], water=False), w=2 * br)  # the real golf ball (GolfPavilion's Ball), keyed like the others
dcx, dcy = (dom[0] + dom[2]) / 2, (dom[1] + dom[3]) / 2; LAND = (300.0, dcy + 46)
ink = np.float32([0.13, 0.13, 0.13])
OW = int(E.get("OUTW", 960)); OH = OW * 9 // 16; OS = OW / 960  # output size: 960x540, or OUTW=3840 for the master (page rasters then want >= 5760 wide)
yyv, xxv = (np.mgrid[0:OH, 0:OW] / OS).astype(np.float32); vig = (((xxv - 480) / 480) ** 2 + ((yyv - 270) / 270) ** 2).astype(np.float32)

def draw(t, f):
    tau = t - H0; img = A.copy(); drift = 0.25 * tau / (N - H0)
    # text uncovered behind the train's last coach / behind the plane's shadow
    hx = -30 + (t - T_IN) / (T_OUT - T_IN) * (960 + TL + 60); tx = hx - TL
    if f >= T_IN:
        X1 = PW if f >= T_OUT else int(np.clip(tx * K, 0, PW)); y0, y1 = int((line[1] - 2) * K), int((line[3] + 2) * K); img[y0:y1, :X1] = B[y0:y1, :X1]
    u = min(1.0, max(0.0, (t - P_IN) / (P_SWAP - P_IN))); plx = 1010 - (1010 - 392) * (1 - (1 - u) ** 1.6); alt = 46 - 26 * u
    if f >= P_IN:
        X0 = 0 if f >= P_SWAP else int(np.clip((plx + 16) * K, 0, PW)); y0, y1 = int((dom[1] - 2) * K), int((dom[3] + 2) * K); img[y0:y1, X0:] = B[y0:y1, X0:]
    for s, x, b in pops:  # shadows first
        if f >= b: sy = spring(t - b); shadow(img, s, x - s.shape[1] / K / 2, BASE, sy, drift)
    if T_IN <= f < T_OUT:  # the train, behind the pop-ups
        blob(img, hx - TL / 2, BASE + 1.5, 3, [0.1, 0.1, 0.1], 0.0); m = np.float32([[1, 0, 0], [0, 1, 0]])
        bob = 0.5 * math.sin(t * 1.9); shadow(img, train, tx, BASE, 1, drift, 0.3); over(img, train, tx, BASE + bob * 0.3)
        for j in range(14):  # steam: one puff every 5 frames from the chimney, left behind, rising and thinning
            t0 = T_IN + 5 * j + 0.0
            if t >= t0:
                age = t - t0; x0 = -30 + (t0 - T_IN) / (T_OUT - T_IN) * (960 + TL + 60) - TL * 0.12
                big = 1.6 if (round(t0) - H0) % 14 == 0 else 1.0; op = 0.5 * max(0.0, 1 - age / 24)
                if op > 0:
                    px_, py_, r_ = x0 - 0.5 * age, BASE - 31 - 1.5 * age ** 0.8, big * (3 + 0.22 * age)
                    blob(img, px_ + 0.5 * (BASE - py_), BASE + 2 + 0.1 * age, r_ * 1.1, [0, 0, 0], op * 0.12, 1.0)  # the puff's shadow on the paper
                    blob(img, px_, py_, r_, paper * 0.7, op * 1.3, 0.6); blob(img, px_ - 0.22 * r_, py_ - 0.28 * r_, r_ * 0.8, [1, 1, 1], op * 1.9, 0.6)
    for s, x, b in pops:
        if f >= b: sy = spring(t - b); over(img, s, x - s.shape[1] / K / 2, BASE, sy)
    if H0 < f < H0 + 14:  # the plane's first pass, high overhead: only its wide soft shadow crosses the page, right to left
        pw, ph = plane.shape[1] / K, plane.shape[0] / K; sh = cv2.resize(plane, None, fx=1.7, fy=1.7); sh[..., :3] = 0; sh = cv2.GaussianBlur(sh, (0, 0), 5 * K)
        over(img, sh, 1040 - (t - H0 - 1) * 100 - pw * 0.85, 300 - (t - H0 - 1) * 9 + ph * 0.85, 1, 0.2)
    if P_IN <= f < P_SWAP:  # the real plane and its shadow sliding over the paper
        pw, ph = plane.shape[1] / K, plane.shape[0] / K
        sh = plane.copy(); sh[..., :3] = 0; sh = cv2.GaussianBlur(sh, (0, 0), 2.2 * K); over(img, sh, plx - pw / 2, dcy + ph / 2, 1, 0.3)
        over(img, plane, plx - 0.3 * alt - pw / 2, dcy - 0.9 * alt + ph / 2)
    if f >= P_SWAP:  # the paper dart: glide, land, unfold flat, creases linger then go
        k = t - P_SWAP; gl = ease(k / 5); x = 386 + (LAND[0] - 386) * gl; y = dcy + (LAND[1] - dcy) * gl; alt = 18 * (1 - gl) ** 2; uf = ease((k - 5) / 14)
        Ld, Wd = 44, 13; dart = [(-Ld / 2, 0), (Ld / 2, -Wd), (Ld / 2 - 5, 0), (Ld / 2, Wd)]; rect = [(-19, -13), (19, -13), (19, 13), (-19, 13)]
        d2 = [(-Ld / 2, 0), (Ld / 2, -Wd), (Ld / 2 - 5, 0)]; d3 = [(-Ld / 2, 0), (Ld / 2 - 5, 0), (Ld / 2, Wd)]
        r2 = [(-19, -13), (19, -13), (19, 0), (-19, 0)][:3] + [(-19, 0)]; r3 = [(-19, 0), (19, 0), (19, 13), (-19, 13)]
        mix = lambda a, b: [(p[0] + (q[0] - p[0]) * uf + x, p[1] + (q[1] - p[1]) * uf + y - alt) for p, q in zip(a, b)]
        up = [(-Ld / 2, 0), (Ld / 2, -Wd), (Ld / 2 - 5, 0), (Ld / 2 - 5, 0)]; lo = [(-Ld / 2, 0), (Ld / 2 - 5, 0), (Ld / 2, Wd), (Ld / 2, Wd)]; lo = [(-Ld / 2, 0), (-Ld / 2, 0), (Ld / 2 - 5, 0), (Ld / 2, Wd)]
        ru = [(-19, 0), (-19, -13), (19, -13), (19, 0)]; ru = [(-19, -13), (19, -13), (19, 0), (-19, 0)]; rl = [(-19, 0), (-19, 13), (19, 13), (19, 0)]; rl = [(-19, 0), (-19, 13), (19, 0), (19, 13)]
        ru = [(-19, 0), (19, -13), (19, 0), (19, 0)] if False else [(-19, -13), (19, -13), (19, 0), (-19, 0)]
        up = [(-Ld / 2, 0), (Ld / 2, -Wd), (Ld / 2 - 5, 0), (-Ld / 2, 0)]; lo = [(-Ld / 2, 0), (-Ld / 2, 0), (Ld / 2, Wd), (Ld / 2 - 5, 0)]; rl = [(-19, 0), (-19, 13), (19, 13), (19, 0)]
        U, Lo = mix(up, ru), mix(lo, rl)
        if k < 19 + 6:
            done = k >= 19; st = 0 if not done else (1 if f - P_SWAP - 19 < 3 else 2)  # after the unfold: creases in two hard steps, then nothing
            if not done:
                so = 0.24 * (1 - 0.6 * uf); S = [(p[0] + 0.35 * alt + 1.5 * (1 - uf), p[1] + 0.55 * alt + alt + 2 * (1 - uf)) for p in U + Lo[::-1]]; poly(img, S, [0, 0, 0], so * 0.6)
                poly(img, U, paper * (1.0 - 0.02 * (1 - uf)), 1.0); poly(img, Lo, paper * (1 - 0.11 * (1 - uf)), 1.0)
                e = 0.45 * (1 - 0.8 * uf)
                for Q in (U, Lo):
                    for a_, b_ in zip(Q, Q[1:] + Q[:1]): seg(img, np.float32(a_), np.float32(b_), ink * 3, e)
            else:
                e = [0, 0.16, 0.08][st]  # only the middle crease stays
                for a_, b_ in (((-19, 0), (19, 0)),): seg(img, np.float32(a_) + np.float32([x, y]), np.float32(b_) + np.float32([x, y]), ink * 3, e)
    if f >= B_IN:  # the golf ball rolls in along the heading's baseline and stops as its full stop
        k = t - B_IN; u = min(1.0, k / 13.6); x = dx + 250 * (1 - u) ** 2.4; hop = 2.2 * abs(math.sin(u * math.pi * 2.0)) * (1 - u); y = ball_y - hop
        blob(img, x + 1.4, dot[3] + 0.8, br * 1.0, [0, 0, 0], 0.4, 0.8); over(img, ballspr, x - br, y + br)
    M, z, u = cam(tau)
    out = cv2.warpAffine(img, M, (OW, OH), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    e = min(1.0, tau / 28)
    out *= (1 - 0.05 * u * vig)[..., None]
    out *= (1 - 0.03 * e * (0.5 + 0.5 * np.sin(2 * np.pi * (xxv + 0.35 * yyv - tau / (N - H0) * 1.6 * 960) / (1.3 * 960))))[..., None].astype(np.float32)
    return out

if __name__ == "__main__":
    for f in range(F0, F1):
        acc = np.zeros((OH, OW, 3), np.float32)
        for s in range(SUB): acc += lin(np.clip(draw(f + SH * s / SUB, f), 0, 1))
        o = (np.clip(enc(acc / SUB), 0, 1) * 255 + 0.5).astype(np.uint8); cv2.imwrite(f"{cd}/f{f:06d}.png", cv2.cvtColor(o, cv2.COLOR_RGB2BGR))
    print("card2 frames", F0, F1 - 1, "sub", SUB)
