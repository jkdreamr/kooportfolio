#!/usr/bin/env python3
"""Reveal v5: film/out/v3/reveal.mp4 (391 f, 960x540, 30 fps) from the 30-fps preview frames. POPUP.md #11 IN, #12, #13.
  c2 98  opens on the moon's cream filling the frame; straight back: it is the picture on a Cognition monitor, and it is
         the typewriter sheet: letters hammer on, the picture pulls back to the typewriter; then one arc across to the
         next monitor, the Beat Lab run-up on it
  b3 28  that monitor's picture is now the frame: Beat Lab, push into the display board; the Go room is on it
  g1 42  the board's picture is now the frame: plumb drop on the Go board, the stone covers the lens
  e1 223 the lens draws back off the stone (g1o, the Go room rendered along the pull-back's own direction) seen through
         the keyhole of the Home door; out to three islands, at dusk throughout (the hour changes while the stone
         covers the lens); the paper closes in from the frame edges, then the fold (popup.mjs), still folding on the last frame
Film-only work done here, on the flat picture: the screens' contents (axis-aligned insets placed from the camera tables),
the hairline captions (site text only), Stanford/Korea laid over the Home pass, the Go room cut into the keyhole."""
import glob, json, math, os, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
OUT = os.path.join(os.path.dirname(__file__), "..", "out")
T = json.load(open(f"{OUT}/v5tables.json"))
W, H, F = 960, 540, 270 / math.tan(math.radians(25))
tmp = f"{OUT}/v5tmp"; os.makedirs(tmp, exist_ok=True); os.makedirs(f"{OUT}/v3", exist_ok=True)
for f in glob.glob(f"{tmp}/*.png"): os.remove(f)
img = lambda sid, k: Image.open(f"{OUT}/{sid}_960x540_30/f{k:06d}.png").convert("RGB")
arr = lambda im: np.asarray(im).astype(float)
ss = lambda x: (lambda x: x * x * (3 - 2 * x))(max(0.0, min(1.0, x)))

def project(cam, p):
    e, t = np.array(cam["pos"]), np.array(cam["target"]); fw = (t - e) / np.linalg.norm(t - e)
    r = np.cross(fw, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, fw); d = np.array(p) - e
    f = 270 / math.tan(math.radians(cam["fov"] / 2)); z = d @ fw
    return 480 + f * (d @ r) / z, 270 - f * (d @ u) / z

def inset(base, src, cam, c, w, h):
    """lay src on the wall rectangle (centre c, w x h m, facing +z) seen by a level camera looking down -z"""
    x0, y0 = project(cam, [c[0] - w / 2, c[1] + h / 2, c[2]]); x1, y1 = project(cam, [c[0] + w / 2, c[1] - h / 2, c[2]])
    sx, sy = src.width / (x1 - x0), src.height / (y1 - y0)
    co = (sx, 0, -x0 * sx, 0, sy, -y0 * sy)
    lay = src.transform((W, H), Image.AFFINE, co, Image.BICUBIC)
    m = Image.new("L", src.size, 255).transform((W, H), Image.AFFINE, co, Image.BILINEAR)
    base.paste(lay, (0, 0), m); return base

FONT = "/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf"
f_t, f_b = ImageFont.truetype(FONT % "Regular", 21), ImageFont.truetype(FONT % "Italic", 19)
def caption(im, a, anchor, at, title, text, dark=False):
    """hairline callout: a dot on the object, a 1-px line to a rule, small serif text; a = 0..1 opacity"""
    if a <= 0: return im
    lay = Image.new("RGBA", (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); ink = (35, 28, 20, 255) if dark else (244, 241, 234, 255); sh = (244, 241, 234, 120) if dark else (20, 16, 12, 170)
    ax, ay = anchor; tx, ty = at; S = 2
    tw = max(d.textlength(title, font=f_t), d.textlength(text, font=f_b)) if text else d.textlength(title, font=f_t)
    for off, col in (((1, 1), sh), ((0, 0), ink)):
        o = lambda x, y: ((x + off[0]) * S, (y + off[1]) * S)
        d.line([o(ax, ay), o(tx, ty + 12), o(tx + tw, ty + 12)], fill=col, width=S)
        d.ellipse([*o(ax - 2, ay - 2), *o(ax + 2, ay + 2)], fill=col)
    lay = lay.resize((W, H), Image.LANCZOS); d = ImageDraw.Draw(lay)
    for off, col in (((1, 1), sh), ((0, 0), ink)):
        d.text((tx + off[0], ty - 13 + off[1]), title, font=f_t, fill=col)
        if text: d.text((tx + off[0], ty + 16 + off[1]), text, font=f_b, fill=col)
    lay.putalpha(lay.getchannel("A").point(lambda v: int(v * a)))
    out = im.convert("RGBA"); out.alpha_composite(lay); return out.convert("RGB")
fade = lambda k, a, b: 1 if a <= k < b else 0  # captions are set at once, on and off

def e1_frame(k, var=""):
    """var "L": dusk and ink arrive later, "E": ink earlier (e1.mjs); the waves below sweep between the states"""
    im = arr(img("e1" + var, k)); ink = 1 if var == "L" else 0 if var == "E" else 1 if 2 * k < 391 else 0  # the sky goes to paper in one frame, on beat 14 (e1.mjs F_INK)
    if k < 133: return im
    for w in ("stanford", "korea"):
        A, B = (f"{OUT}/e1{var}_{w}{m}_960x540_30/f{k:06d}.png" for m in ("", "_m"))
        assert os.path.exists(A) and os.path.exists(B), A
        A, B = arr(Image.open(A).convert("RGB")), arr(Image.open(B).convert("RGB"))
        al = np.clip((np.abs(A - B).max(axis=2) - 5) / 8, 0, 1)
        lab, n = ndimage.label(al > 0.5); comp = im
        if n:
            sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); big = lab == (1 + int(np.argmax(sz)))
            edge = big[0].any() or big[-1].any() or big[:, 0].any() or big[:, -1].any()
            if sz.max() >= 8000 or edge or ink < 1:
                keep = np.isin(lab, np.unique(lab[ndimage.binary_dilation(big, iterations=14) & (lab > 0)]))
                al = al * keep
                al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))).astype(float)[..., None] / 255
                comp = im * (1 - al) + A * al
        # once the sky is paper in every pass, the darker of the two pictures is the relief
        im = comp * ink + np.minimum(im, A) * (1 - ink) if ink < 1 else comp
    return im

CS = T["c2_screen"]; CS2 = T["c2_screen2"]; BS = T["b3_screen"]
i = 0; cuts = []
def put(im):
    global i
    (im if isinstance(im, Image.Image) else Image.fromarray(np.clip(im, 0, 255).round().astype(np.uint8))).save(f"{tmp}/{i:06d}.png"); i += 1
def b3pic(k): return inset(img("b3", k), img("g1", k), T["b3"][2 * k], BS["c"], BS["w"], BS["h"])  # the Go room is on the Beat Lab board throughout
def screen(sid, k):
    """a shot's frame k as the picture on a 2.39 x 0.99 m monitor: the shot itself full height, its 3x-wide pass at the sides"""
    cw = 540 * CS["w"] / CS["h"]
    scr = img(sid + "_w", k).crop((480 - cw / 6, 270 - 90, 480 + cw / 6, 270 + 90)).resize((round(cw), 540), Image.BICUBIC)
    scr.paste(b3pic(k) if sid == "b3" else img(sid, k), ((scr.width - 960) // 2, 0)); return scr
def on_screen(cam, sc, x, y):
    """where pixel (x, y) of a shot's frame lands when that frame is the picture on monitor sc"""
    x0, y0 = project(cam, [sc["c"][0] - sc["w"] / 2, sc["c"][1] + sc["h"] / 2, sc["c"][2]]); x1, y1 = project(cam, [sc["c"][0] + sc["w"] / 2, sc["c"][1] - sc["h"] / 2, sc["c"][2]])
    cw = 540 * sc["w"] / sc["h"]; return x0 + (x + (cw - 960) / 2) / cw * (x1 - x0), y0 + y / 540 * (y1 - y0)
# Captions only where there is time to read them: a short one, at least a second, never across a join.
for k in range(98):
    cam = T["c2"][2 * k]; tc = T["t1"][2 * k]; S = tc["target"]
    im = inset(img("c2", k), screen("t1", k), cam, CS["c"], CS["w"], CS["h"])
    im = inset(im, screen("b3", max(0, k - 56)), cam, CS2["c"], CS["w"], CS["h"])
    ax, ay = on_screen(cam, CS, *project(tc, [S[0] + 0.75, S[1] + 0.1, S[2]]))
    put(caption(im, fade(k, 24, 58), (ax, ay), (ax + 40, ay - 60), "Essay folder", "", True))
cuts.append(i)  # the second monitor's picture becomes the frame: the Beat Lab run-up carries on
for k in range(42, 70): put(b3pic(k))
cuts.append(i)  # the board's picture becomes the frame: the Go drop carries on
for k in range(70, 112):
    put(caption(img("g1", k), fade(k, 72, 106), (585, 235), (640, 150), "Go", "Josh plays Go.", True))
cuts.append(i)  # the black stone covers the lens; the lens draws back off it, and that view is behind the keyhole of the Home door
yy, xx = np.mgrid[0:H, 0:W]
def e1_cam(k):
    u = 2 * k / 445; w = 0.012 * (560 / 0.012) ** (0.25 * u + 0.75 * (1 - (1 - u) ** 3)); K0, C = np.array([-10.4255, 1.586, -7.7245]), np.array([0, -14, -16.0])
    tg = K0 + (C - K0) * w / 560; d = np.array([math.sin(0.58) * math.cos(0.73), math.sin(0.73), math.cos(0.58) * math.cos(0.73)])
    return {"pos": tg + d * w / 1.121, "target": tg, "fov": 35}
Rv, Bk = np.array([math.cos(0.58), 0, -math.sin(0.58)]), np.array([-math.sin(0.58), 0, -math.cos(0.58)])
ISLES = [np.array([-6, 0, -18.0])] + [np.array([0, 0, -16.0]) + Rv * r + Bk * 50 for r in (-118, 118)]
def reach(k, pts):
    """distance of every pixel from the nearest of the islands, in ground metres (the lens looks down 42 degrees)"""
    cam = e1_cam(k); m = 2 * np.linalg.norm(cam["pos"] - cam["target"]) * math.tan(math.radians(17.5)) / H
    return np.min([np.hypot(xx - x, (yy - y) / math.sin(0.73)) * m for x, y in (project(cam, p) for p in pts)], axis=0)
NKEY = len(glob.glob(f"{OUT}/e1_key_960x540_30/*.png"))
for k in range(223):
    im = e1_frame(k)
    if 190 <= k < 203:  # the paper closes in from the frame edges to the islands' shores; then the fold carries on inwards (e1.mjs)
        far = reach(k, ISLES); edge = 75 + (far.max() - 75) * (1 - (k - 189) / 13)
        im = np.where((far > edge)[..., None], im if k >= 196 else e1_frame(k, "E"), e1_frame(k, "L") if k >= 196 else im)
    if k < min(NKEY, 44):  # behind the keyhole: the Go room, rendered along this same lens direction, drawing back off the stone
        hole = (np.abs(arr(img("e1_key", k)) - arr(img("e1", k))).max(axis=2) > 40).astype(np.uint8) * 255
        a = np.asarray(Image.fromarray(hole).filter(ImageFilter.GaussianBlur(0.7))).astype(float)[..., None] / 255
        im = im * (1 - a) + arr(img("g1o", k + 2)) * a
    put(im)
assert i == 391, i
print("cuts at", cuts)
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", f"{OUT}/v3/reveal.mp4"])
# the joins: every frame from 6 before to 6 after each, one row per join (first row: the opening, frames 0-12)
rows = [6] + cuts
strip = Image.new("RGB", (13 * 240 + 12 * 3, len(rows) * 135 + (len(rows) - 1) * 4), (255, 255, 255))
for r, c in enumerate(rows):
    for j in range(13):
        t = Image.open(f"{tmp}/{c - 6 + j:06d}.png").resize((240, 135), Image.LANCZOS)
        ImageDraw.Draw(t).text((5, 3), str(c - 6 + j), fill=(255, 60, 60)); strip.paste(t, (j * 243, r * 139))
strip.save(f"{OUT}/v3/reveal_joins.png")
