#!/usr/bin/env python3
"""cover.py <frames dir> : the cover frames of the pass-through joins (film-only surface textures, approved).

On the two frames either side of a cut the object is on the glass: its surface covers the whole frame. The takes
cannot draw that (the lens is inside the mesh), so those four frames are drawn here from a painted material:
streaks along the object's spin or travel (already blurred by the amount it moves in half a frame, like the render's
shutter), a terminator/vignette so it reads as a lit curved surface, the outgoing material becoming the incoming one
(10, 35 | 65, 90 %), and mean luma stepping evenly from the object in the frame before the cover to the object in the
frame after it (monotonic).
Join 83 is the oar's spray: a sheet of water thrown up-right from the blade over 77-80, covering the lens 81-83,
running off up-right over 84-88, and seven drops left on the glass that slide off by 95.
"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter
d = sys.argv[1]; W, H = Image.open(f"{d}/f000000.png").size; SC = W // 960  # drawn in 960x540 units, at SC times the detail (the 4K master: SC = 4)
ld = lambda i: np.asarray(Image.open(f"{d}/f{i:06d}.png").convert("RGB")).astype(np.float32)
sv = lambda i, a: Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8)).save(f"{d}/f{i:06d}.png")
LW = np.array([0.299, 0.587, 0.114], np.float32)
Y = lambda a: float((a @ LW).mean())
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
xs, ys, W0, H0 = (xx + 0.5) / SC - 0.5, (yy + 0.5) / SC - 0.5, 960, 540
rng = np.random.default_rng(5)

def blur1(a, n, axis, wrap=True):
    """box blur of n samples along an axis (the shutter)"""
    n = max(1, int(round(n)))
    if n == 1: return a
    k = np.ones(n, np.float32) / n
    pad = [(0, 0)] * a.ndim; pad[axis] = (n, n)
    b = np.pad(a, pad, mode="wrap" if wrap else "edge")
    b = np.apply_along_axis(lambda v: np.convolve(v, k, mode="same"), axis, b)
    sl = [slice(None)] * a.ndim; sl[axis] = slice(n, -n)
    return b[tuple(sl)]

def polar(cx, cy):
    r = np.hypot(xx - cx, yy - cy); th = np.arctan2(yy - cy, xx - cx)
    return r, th

def sample(tex, u, v):
    """tex[v, u] with u wrapping, v clamped, bilinear in u"""
    h, w = tex.shape[:2]
    u = (u % 1.0) * w; v = np.clip(v, 0, 0.9999) * h
    u0 = np.floor(u).astype(int) % w; u1 = (u0 + 1) % w; f = (u - np.floor(u))[..., None] if tex.ndim == 3 else u - np.floor(u)
    vi = v.astype(int)
    return tex[vi, u0] * (1 - f) + tex[vi, u1] * f

# ---- painted materials, in (angle, radius) or (x, y) texture space; values are RGB multipliers around 1 -------------
def tex_wheel():  # pale urethane face: radial scuffs, red print, bearing and axle nut at the centre
    t = np.ones((256, 1024, 3), np.float32)
    for _ in range(110):
        u = rng.integers(0, 1024); w = rng.integers(1, 7); r0 = rng.integers(60, 200); t[r0:r0 + rng.integers(20, 120), u:u + w] *= rng.uniform(0.45, 0.8)
    t[70:250, 150:215] *= np.array([1.0, 0.42, 0.34]); t[40:256, 560:600] *= 0.5
    t[36:62] *= 0.28; t[14:36] *= np.array([0.62, 0.64, 0.68]); t[:14] *= 0.3
    for k in range(6): t[14:36, k * 170:k * 170 + 40] *= 1.35
    return t
def tex_cork():   # cream kid leather: speckle, seams, dark stitched band, feather roots outside it
    t = np.ones((256, 1024, 3), np.float32) * (1 + 0.1 * rng.standard_normal((256, 1024, 1)).astype(np.float32))
    for k in range(6): t[:150, k * 170:k * 170 + 6] *= 0.6
    t[150:176] *= np.array([0.36, 0.26, 0.2]); t[158:168, ::20] = 1.25; t[158:168, 1::20] = 1.25; t[158:168, 2::20] = 1.25
    for k in range(16): t[176:, k * 64:k * 64 + 26] *= 0.55
    t[60:110, 300:372] *= np.array([1.0, 0.42, 0.34])
    return t
def tex_leather():  # pebbled leather, seams, a white stripe and the laces (cartesian, tiles vertically)
    t = np.ones((1024, 960, 3), np.float32) * (1 + 0.22 * rng.standard_normal((1024, 960, 1)).astype(np.float32))
    t[:, 150:162] *= 0.4; t[:, 800:812] *= 0.4
    t[120:170] = 2.6; t[430:700, 462:498] = 2.6
    for k in range(8): t[445 + k * 32:457 + k * 32, 400:560] = 2.6
    return t
def tex_ribs():   # the cup liner: white plastic ribs down a dark wall
    t = np.ones((256, 1024, 3), np.float32) * 0.55
    for k in range(24): t[:, k * 1024 // 24:k * 1024 // 24 + 14] = 2.6
    t[:, :, :] *= (1 + 0.08 * rng.standard_normal((256, 1024, 1)).astype(np.float32))
    return t
def tex_net():    # the net: white cords crossing in diamonds
    v, u = np.mgrid[0:256, 0:1024].astype(np.float32)
    a = np.abs(((u / 1024 * 12 + v / 256 * 3) % 1) - 0.5) < 0.09; b = np.abs(((u / 1024 * 12 - v / 256 * 3) % 1) - 0.5) < 0.09
    return np.where((a | b)[..., None], 2.6, 0.55).astype(np.float32) * np.ones(3, np.float32)

def spin(tex, ang, dang, cx, cy, R):
    """polar material turned by ang (turns), blurred over dang turns of rotation; R: radius in px of the texture's outer edge"""
    t = blur1(tex, dang * tex.shape[1], 1)
    r, th = polar(cx, cy)
    return sample(t, th / (2 * np.pi) + ang, r / R)
def zoom(tex, s, ds, cx, cy, R):
    """polar material streaming outward from the centre: radius scaled by s, blurred over ds of the texture height"""
    t = blur1(tex, ds * tex.shape[0], 0)
    r, th = polar(cx, cy)
    return sample(t, th / (2 * np.pi), ((np.log(np.maximum(r, 1) / R) * 0.35 + s) % 1.0))
def slide(tex, off, doff, sx):
    """cartesian material moving down the frame: off in texture heights, blurred over doff"""
    t = blur1(tex, doff * tex.shape[0], 0)
    return sample(np.swapaxes(t, 0, 1), yy / H * 0.55 + off, xx / W * sx % 1.0 * 0.999)

def shade(cx, cy):  # terminator: the surface falls away from the lit side toward the far edge, darker at the corners
    r = np.hypot((xx - cx) / W, (yy - cy) / W)
    return (1.12 - 0.75 * np.clip(r, 0, 1) ** 1.6 - 0.1 * (xx / W - 0.5) + 0.1 * (0.5 - yy / H))[..., None]

def centre(a, k=0.1):  # colour of what sits at the frame centre (the object)
    return np.median(a[int(H * (0.5 - k)):int(H * (0.5 + k)), int(W * (0.5 - k)):int(W * (0.5 + k))].reshape(-1, 3), 0)

def cover(c, out, inn, col=centre):
    """out, inn: functions (k) -> RGB multiplier field for cover frame k = 0..3 (c-2 .. c+1)"""
    a, b = col(ld(c - 3)), col(ld(c + 2)); la, lb = Y(ld(c - 3)), Y(ld(c + 2)); res = []  # levels: the whole frame either side, so the four frames step evenly from one to the other
    for k, w in enumerate((0.10, 0.35, 0.65, 0.90)):
        m = out(k) * (1 - w) + inn(k) * w
        base = a * (1 - w) + b * w
        img = base * m
        g = (img @ LW)[..., None] * np.array([1.0, 0.98, 0.94], np.float32); wh = np.clip((m.mean(-1, keepdims=True) - 1.3) / 1.0, 0, 1)
        img = (img * (1 - wh) + g * wh) * shade(W * 0.5, H * 0.5)  # painted white (laces, ribs, cords, stitches) stays white, not the base tint
        tgt = la + (lb - la) * (k + 1) / 5
        img *= tgt / max(1e-3, Y(img)); img = np.asarray(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32); sv(c - 2 + k, img); res.append(round(Y(np.clip(img, 0, 255))))
    print(f"join {c}: luma {la:.0f} -> {res} -> {lb:.0f}; texture std {[round(float((ld(c - 2 + k) @ LW).std()), 1) for k in range(4)]}")

def noise0(h, w, cell, seed):
    r = np.random.default_rng(seed); a = r.random((h // cell + 2, w // cell + 2)).astype(np.float32)
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(np.float32) / 255

def spray(c=82, x0=0.22, y0=0.93, ang=-38):
    """the oar's sheet of spray: thrown from the blade (x0, y0 of the frame) up-right, covers the lens on c-2..c, runs off the same way"""
    ux, uy = np.cos(np.radians(ang)), np.sin(np.radians(ang))
    s = (xs - x0 * W0) * ux + (ys - y0 * H0) * uy; p = -(xs - x0 * W0) * uy + (ys - y0 * H0) * ux  # along / across the throw
    S = 2048; noise = lambda h, w, cell, seed: noise0(h * SC if h > 1 else 1, w * SC, cell * SC, seed); body = noise(512, S, 24, 1) * 0.6 + noise(512, S, 6, 2) * 0.4; body = blur1(body, 55 * SC, 1) * (0.55 + 0.9 * noise(512, S, 3, 13))  # streaked along the throw (half a frame of travel)
    foam = np.clip((blur1(noise(512, S, 5, 3), 40 * SC, 1) - 0.52) * 9, 0, 1); drops = np.clip((noise(512, S, 7, 4) * 0.6 + noise(512, S, 3, 5) * 0.4 - 0.66) * 14, 0, 1) * (noise(512, S, 60, 8) > 0.5); drops = blur1(drops, 9 * SC, 1)  # thrown drops in clumps: short fat blobs, not parallel dashes
    edge = noise(1, 2048, 40, 6)[0] * 420 - 210 + noise(1, 2048, 9, 7)[0] * 120 - 60  # a ragged front: tongues and gaps, not a straight line
    look = lambda t, off: t[np.clip(((p * 0.45 + 256) * SC).astype(int), 0, 512 * SC - 1), ((s - off) * 0.9 * SC).astype(int) % (S * SC)]
    e = edge[np.clip(((p + 1024) * SC).astype(int), 0, 2048 * SC - 1)]
    lead = {c - 6: 50, c - 5: 130, c - 4: 220, c - 3: 320}; trail = {c + 1: 600, c + 2: 1000}  # under half the frame while it is thrown (76-79), the lens covered on 80-82, off the lens by 85
    water = np.array([16, 62, 78], np.float32); white = np.array([172, 216, 222], np.float32)
    fr = {f: ld(f) for f in range(c - 6, c + 14)}
    la, lb = Y(fr[c - 3]), Y(fr[c + 1])
    for f in range(c - 6, c + 6):
        off = 250.0 * (f - c)
        A = np.ones((H, W), np.float32)
        if f in lead: A = np.clip((lead[f] + e - s) / 40, 0, 1) * np.clip((look(noise(512, S, 30, 9), off) - 0.38) * 14, 0, 1)  # holes in the thrown sheet: the crew shows through it
        if f in trail: A = np.clip((s - trail[f] - e) / 40, 0, 1)
        if f > c and f not in trail: A = A * 0
        b, fo = look(body, off), look(foam, off)
        k = 1.0 if f < c - 2 else (0.75 if f > c else 1.0 - 0.25 * (f - (c - 3)) / 4)  # the sheet over the lens shades itself, one way
        sheet = (water * (0.55 + 0.9 * b)[..., None] * (1 - fo[..., None]) + white * fo[..., None]) * k * shade(W * x0, H * y0)
        img = fr[f] * (1 - A[..., None]) + sheet * A[..., None]
        if f in lead:  # drops thrown ahead of the sheet
            dr = look(drops, off) * np.clip((lead[f] + 320 + e - s) / 60, 0, 1) * (1 - A); img = img * (1 - dr[..., None]) + white * dr[..., None]
        fr[f] = img
    # seven drops left on the glass: each a small lens (the picture behind it upside down), sliding off down the frame
    r = np.random.default_rng(12); D = [(r.uniform(0.12, 0.88) * W0, r.uniform(0.3, 0.72) * H0, r.uniform(15, 30)) for _ in range(7)]
    for f in range(c + 1, c + 13):
        img = fr[f]; src = img.copy(); k = f - (c + 1)
        for i, (dx, dy0, R) in enumerate(D):
            v = 0.9 * (k + 0.3 * i) ** 2 * 2; dy = dy0 + 0.9 * (k + 0.3 * i) ** 3 / 2.2; st = min(1.7, 1 + v / 60)  # stretched down by its own speed (the shutter)
            if dy - R * st > H0: continue
            q = np.hypot((xs - dx) / R, (ys - dy) / (R * st)); m = q < 1
            if (dx - x0 * W0) * ux + (dy - y0 * H0) * uy > trail.get(f, 1e9): continue  # still under the sheet
            sx = np.clip(((dx - (xs - dx) * 2.2) + 0.5) * SC - 0.5, 0, W - 1).astype(int); sy = np.clip(((dy - (ys - dy) * 2.2 / st) + 0.5) * SC - 0.5, 0, H - 1).astype(int)
            lens = src[sy, sx] * (1.15 - 0.55 * q[..., None] ** 4); hl = np.exp(-(((xs - dx + R * 0.35) / (R * 0.22)) ** 2 + ((ys - dy + R * 0.4 * st) / (R * 0.22 * st)) ** 2))
            img = np.where(m[..., None], lens + 150 * hl[..., None], img)
        fr[f] = img
    for f in range(c - 6, c + 13): sv(f, fr[f])
    print(f"join {c}: spray luma {[round(Y(np.clip(fr[f], 0, 255))) for f in range(c - 4, c + 4)]}")

def warp(a, z, cx, cy, rot=0.0):
    """the frame magnified z times about (cx, cy) (pixels), turned rot radians"""
    c, n = np.cos(rot) / z, np.sin(rot) / z
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return np.asarray(im.transform((W, H), Image.AFFINE, (c, -n, cx - c * cx + n * cy, n, c, cy - n * cx - c * cy), Image.BILINEAR)).astype(np.float32)
def push(a, z, cx, cy, rot=0.0, drot=0.0, sm=1.25, n=9):
    """the same, smeared over the frame's own travel toward the lens (z/sm .. z*sm) and its turn (drot): the shutter"""
    return sum(warp(a, z * sm ** (2 * i / (n - 1) - 1), cx, cy, rot + drot * (i / (n - 1) - 0.5)) for i in range(n)) / n
def through(c0, c1, ca, cb, spin=0.0):
    """pass-through made of the two renders themselves: frames c0..c1 are the last frame before (c0-1) carried on toward the lens about
    its object's centre ca, and the first frame after (c1+1) coming off the lens about cb, at one constant rate (x r per frame) both
    sides; in the middle frames, where both are far inside their object's surface, one surface becomes the other."""
    n = c1 - c0 + 1; a, b = ld(c0 - 1), ld(c1 + 1); r = 1.5 if n <= 4 else (1.38 if n <= 6 else 1.3); la, lb = Y(a), Y(b); res = []
    for k in range(n):
        u = (k + 1) / (n + 1); w = np.clip((u - 0.25) / 0.5, 0, 1); w = w * w * (3 - 2 * w)
        A = push(a, r ** (k + 1), ca[0] * W, ca[1] * H, spin * (k + 1), spin)
        B = push(b, r ** (n - k), cb[0] * W, cb[1] * H, -spin * (n - k), spin)
        img = A * (1 - w) + B * w
        img *= (la + (lb - la) * u) / max(1e-3, Y(img)); sv(c0 + k, img); res.append(round(Y(np.clip(img, 0, 255))))
    print(f"through {c0}-{c1}: luma {la:.0f} -> {res} -> {lb:.0f}")
def settle(c=307, n=8):
    """the ball was growing 4% a frame into the cut and is 9% smaller and still after it: the frames after ease down from the size it had"""
    box = lambda a: (lambda m: np.nonzero(m.any(0))[0])(a.min(-1) > 150)
    xs0, xs1 = box(ld(c - 1)), box(ld(c)); k = (xs0.max() - xs0.min()) * 1.02 / (xs1.max() - xs1.min())
    for i in range(n): sv(c + i, warp(ld(c + i), 1 + (k - 1) * (1 - (i + 1) / (n + 1)) ** 2, W / 2, H / 2))
    print(f"settle {c}: x{k:.3f}")

def xsky(c=239, n=5, take="takes/s9M", t0=44):
    """the stadium's sky becomes the course's over n frames instead of in one: the football is at the same place, size and tumble in
    both takes over these frames, so only what is behind it changes (levels are equal either side: no ramp)"""
    root = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[1])))
    for k in range(n):
        a = np.asarray(Image.open(f"{root}/{take}/f{t0 + k:06d}.png").convert("RGB")).astype(np.float32); w = (k + 1) / (n + 1); w = w * w * (3 - 2 * w)
        sv(c + k, a * (1 - w) + ld(c + k) * w)
    print(f"xsky {c}-{c + n - 1}")
def xball(c=307, n=2):
    """the same white ball, centred and (after settle) the same size either side of the cut: the ground behind it changes over
    2n frames instead of one. The first frame after the cut is laid under the frames before it, the last frame before it over the frames after."""
    A, B = ld(c - 1), ld(c)
    for i, f in enumerate(range(c - n, c + n)):
        w = (i + 1) / (2 * n + 1)
        sv(f, (ld(f) * (1 - w) + B * w) if f < c else (A * (1 - w) + ld(f) * w))
    print(f"xball {c - n}-{c + n - 1}")

if __name__ == "__main__":
    which = set(map(int, sys.argv[2:])) or {83, 139, 195, 251, 307, 363, 391}
    if 83 in which: spray()
    if 139 in which: through(135, 142, (0.55, 0.5), (0.48, 0.5), spin=0.12)  # wheel -> cork, turning the same way throughout
    if 195 in which: through(191, 198, (0.42, 0.5), (0.5, 0.5))              # the cork's brown band -> the football's leather
    if 239 in which: xsky(239)                                               # (391-frame cut only: the football under the course's sky)
    if 251 in which: through(248, 253, (0.471, 0.453), (0.475, 0.65), spin=0.08) # the football's dark leather -> the plate's black rubber face, turning the same way
    if 307 in which: through(305, 310, (0.5, 0.46), (0.491, 0.478))              # the sleeve's steel end -> the golf ball, the sky coming in round it as it shrinks
    if 363 in which: settle(363); xball(363)                                 # the driven ball -> the same ball on the green
    if 391 in which: through(385, 390, (0.5, 0.8), (0.5, 0.5))               # down into the cup's dark red wall -> the ball's underside
