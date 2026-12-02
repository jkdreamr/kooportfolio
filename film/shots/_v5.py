#!/usr/bin/env python3
"""Reveal v5: film/out/v3/reveal.mp4 (391 f, 960x540, 30 fps) from the 30-fps preview frames. POPUP.md #11 IN, #12, #13.
  t1 70  typed sheet fills the frame, letters hammer on, pull back to the typewriter
  c2 28  the Writing shot carries on, on a Cognition monitor; one arc out and across to the next monitor, the Beat Lab run-up on it
  b3 28  that monitor's picture is now the frame: Beat Lab, push into the display board; the Go room is on it
  g1 42  the board's picture is now the frame: plumb drop on the Go board
  e1 223 from the stone's black: the lit Go room behind the keyhole, receding; out to three islands; dusk, paper sky and the fold in single-frame steps (popup.mjs)
Film-only work done here, on the flat picture: the screens' contents (axis-aligned insets placed from the camera tables),
the hairline captions (site text only), and Stanford/Korea laid over the Home pass."""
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

def e1_frame(k):
    im = arr(img("e1", k)); ink = 1 if 2 * k < 391 else 0  # the sky goes to paper in one frame, on beat 14 (e1.mjs F_INK)
    if k < 133: return im
    for w in ("stanford", "korea"):
        A, B = (f"{OUT}/e1_{w}{m}_960x540_30/f{k:06d}.png" for m in ("", "_m"))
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

ROOM = Image.open(f"{OUT}/stills/goroom.png").convert("RGB")
CS = T["c2_screen"]; CS2 = T["c2_screen2"]; BS = T["b3_screen"]
def screen(sid, k):
    """a shot's frame k as the picture on a 2.39 x 0.99 m monitor: the shot itself full height, its 3x-wide pass at the sides"""
    cw = 540 * CS["w"] / CS["h"]
    scr = img(sid + "_w", k).crop((480 - cw / 6, 270 - 90, 480 + cw / 6, 270 + 90)).resize((round(cw), 540), Image.BICUBIC)
    sharp = img(sid, k)
    if sid == "b3": sharp = inset(sharp, img("g1", k), T["b3"][2 * k], BS["c"], BS["w"], BS["h"])  # the Go room is already on the Beat Lab board
    scr.paste(sharp, ((scr.width - 960) // 2, 0)); return scr
i = 0; cuts = []
def put(im):
    global i
    (im if isinstance(im, Image.Image) else Image.fromarray(np.clip(im, 0, 255).round().astype(np.uint8))).save(f"{tmp}/{i:06d}.png"); i += 1
for k in range(70):
    cam = T["t1"][2 * k]; S = cam["target"]
    put(caption(img("t1", k), fade(k, 42, 70), project(cam, [S[0] + 0.75, S[1] + 0.1, S[2]]), (470, 40), "Essay folder", "Josh loves to write: poetry, songwriting and essays.", True))
cuts.append(i)  # the frame becomes a monitor: the Writing shot carries on, on the screen
for k in range(28):
    cam = T["c2"][2 * k]
    im = inset(img("c2", k), screen("t1", 70 + k), cam, CS["c"], CS["w"], CS["h"])
    im = inset(im, screen("b3", k), cam, CS2["c"], CS["w"], CS["h"])
    put(caption(im, fade(k, 7, 21), project(cam, [-2.1, 3.25, 10.88]), (300, 60), "Chief of Staff, APAC", "Cognition makes Devin, the AI software engineer."))
cuts.append(i)  # the second monitor's picture becomes the frame: the Beat Lab run-up carries on
for k in range(28):
    cam = T["b3"][56 + 2 * k]
    im = inset(img("b3", 28 + k), img("g1", 28 + k), cam, BS["c"], BS["w"], BS["h"])
    put(caption(im, fade(k, 0, 14), project(cam, [1.1, 1.25, -2.0]), (150, 60), "Fairytale", "Josh debuted with the digital single “Fairytale” under Korean hip hop label Dejavu Group.", True))
cuts.append(i)  # the board's picture becomes the frame: the Go drop carries on
for k in range(56, 98):
    put(caption(img("g1", k), fade(k, 63, 91), (585, 235), (640, 150), "Go", "Josh plays Go.", True))
cuts.append(i)  # the black stone covers the lens; that black is the inside of the keyhole, the lit Go room behind it for 9 frames
for k in range(223):
    im = e1_frame(k)
    if k < 11:  # the room behind the keyhole, receding down the dark bore faster than the hole itself shrinks
        hole = np.abs(arr(img("e1_key", k)) - arr(img("e1", k))).max(axis=2) > 40
        w = 900 * 0.62 ** k
        if hole.any() and w >= 10:
            ys, xs = np.nonzero(hole); cx, cy = xs.mean(), ys.mean(); h = w * 9 / 16
            r = arr(ROOM.resize((max(1, round(w)), max(1, round(h))), Image.LANCZOS))
            x0, y0 = round(cx - r.shape[1] / 2), round(cy - r.shape[0] / 2)
            yy, xx = np.mgrid[0:H, 0:W]; rad = np.hypot((xx - cx) / (w / 2), (yy - cy) / (h / 2))
            a = np.clip((1 - rad) / 0.45, 0, 1); a = a * a * (3 - 2 * a) * hole  # lit middle falling off into the dark of the bore
            lay = np.zeros((H, W, 3)); ya, yb, xa, xb = max(0, y0), min(H, y0 + r.shape[0]), max(0, x0), min(W, x0 + r.shape[1])
            lay[ya:yb, xa:xb] = r[ya - y0:yb - y0, xa - x0:xb - x0]
            im = im * (1 - a[..., None]) + lay * a[..., None]
    put(im)
assert i == 391, i
print("cuts at", cuts)
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", f"{OUT}/v3/reveal.mp4"])
# the joins: 3 frames either side of each, one row per join
strip = Image.new("RGB", (6 * 320 + 5 * 4, len(cuts) * 180 + (len(cuts) - 1) * 4), (255, 255, 255))
for r, c in enumerate(cuts):
    for j in range(6):
        t = Image.open(f"{tmp}/{c - 3 + j:06d}.png").resize((320, 180), Image.LANCZOS)
        ImageDraw.Draw(t).text((6, 4), str(c - 3 + j), fill=(255, 60, 60)); strip.paste(t, (j * 324, r * 184))
strip.save(f"{OUT}/v3/reveal_joins.png")
