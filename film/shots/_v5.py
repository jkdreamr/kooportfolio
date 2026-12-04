#!/usr/bin/env python3
"""Reveal v8: film/out/v3/reveal.mp4 (447 f, 960x540, 30 fps) from the 30-fps frames (MB=_mb8: motion-blurred renders).
  c2 42  opens on the moon's cream (244,241,234) filling the frame; straight back (the film's one pull-back): it is the
         picture on a Cognition monitor. On beat 1 the picture becomes the Writing room
  t1 98  that picture is the frame: forward to the typewriter, the essay line typed as the lens arrives and held
  b3 50  Beat Lab: level push over the pads into the display board, where the cinema is playing
  ci 42  the Home cinema: up the aisle to the screen, where Banner Rush is playing; the screen becomes the frame
  br 56  Banner Rush (real match): a card dragged from the hand, down onto the lane behind the troops, a lookout falls, the Go Stone spell lands and comes up to the lens
  g1 34  Go: that stone falls away from the lens into the fingers, which set it on the board on beat 22; it covers the lens
  kh 139 that black is the inside of the Home door's keyhole: out through it, forward, and one rise over Home onto
         paper_close's first frame (site flight table index 95, hour 19.2)
Film-only work done here, on the flat picture: the monitor's picture in c2 (an axis-aligned inset placed from the camera table)."""
import glob, json, math, os, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
OUT = os.path.join(os.path.dirname(__file__), "..", "out")
T = json.load(open(f"{OUT}/v5tables.json"))
RES = os.environ.get("RES", "960x540")  # RES=3840x2160: the 4K master, from 3840x2160 renders; every pixel measure below scales with SC
W, H = map(int, RES.split("x")); SC = H // 540; F = H / 2 / math.tan(math.radians(25)); SUF = "" if SC == 1 else f"_{H}"
tmp = f"{OUT}/v5tmp{SUF}"; os.makedirs(tmp, exist_ok=True); os.makedirs(f"{OUT}/v3", exist_ok=True)
for f in glob.glob(f"{tmp}/*.png"): os.remove(f)
MB = os.environ.get("MB", "_mb8")  # motion-blurred renders (render.mjs --subframes 8)
img = lambda sid, k: Image.open(f"{OUT}/{sid}_{RES}_30{MB}/f{k:06d}.png").convert("RGB")
arr = lambda im: np.asarray(im).astype(float)
ss = lambda x: (lambda x: x * x * (3 - 2 * x))(max(0.0, min(1.0, x)))

def project(cam, p):
    e, t = np.array(cam["pos"]), np.array(cam["target"]); fw = (t - e) / np.linalg.norm(t - e)
    r = np.cross(fw, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, fw); d = np.array(p) - e
    f = H / 2 / math.tan(math.radians(cam["fov"] / 2)); z = d @ fw
    return W / 2 + f * (d @ r) / z, H / 2 - f * (d @ u) / z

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

CS = T["c2_screen"]; CS2 = T["c2_screen2"]; BS = T["b3_screen"]
i = 0; cuts = []
def put(im):
    global i
    (im if isinstance(im, Image.Image) else Image.fromarray(np.clip(im, 0, 255).round().astype(np.uint8))).save(f"{tmp}/{i:06d}.png"); i += 1
def screen(sid, k):
    """a shot's frame k as the picture on a 2.39 x 0.99 m monitor: the shot itself full height, its 3x-wide pass at the sides"""
    cw = H * CS["w"] / CS["h"]
    scr = img(sid + "_w", k).crop((W / 2 - cw / 6, H / 2 - H / 6, W / 2 + cw / 6, H / 2 + H / 6)).resize((SC * round(cw / SC), H), Image.BICUBIC)
    scr.paste(img(sid, k), ((scr.width - W) // 2, 0)); return scr
def on_screen(cam, sc, x, y):
    """where pixel (x, y) of a shot's frame lands when that frame is the picture on monitor sc"""
    x0, y0 = project(cam, [sc["c"][0] - sc["w"] / 2, sc["c"][1] + sc["h"] / 2, sc["c"][2]]); x1, y1 = project(cam, [sc["c"][0] + sc["w"] / 2, sc["c"][1] - sc["h"] / 2, sc["c"][2]])
    cw = H * sc["w"] / sc["h"]; return x0 + (x + (cw - W) / 2) / cw * (x1 - x0), y0 + y / H * (y1 - y0)
K1 = os.environ.get("K1DIR", f"/home/ubuntu/wt-home/film/out/kh_{RES}_30{MB}")  # kh.mjs renders in a film/s-home checkout (shots/local/README.md)
def moon(k):
    """the monitor's first picture: Korea night's moon (#F4F1EA; flat cap facing the lens, blue-grey maria, craters and a darker
    limb outside it, as in film/s-korea-night _rings.mjs) on its night sky. The shading is faint on frame 0 and full by frame 8."""
    shade, edge, stars = _moon()
    cream, mare, sky = np.array([244, 241, 234.0], np.float32), np.array([120, 128, 150.0], np.float32), np.array([9, 13, 30.0], np.float32)
    disc = cream + (mare - cream) * (shade * np.float32(0.3 + 0.7 * ss(k / 8)))[..., None]
    return Image.fromarray(np.clip(disc * edge + (sky + stars) * (1 - edge), 0, 255).astype(np.uint8))
_mc = []
def _moon():
    """the parts of the moon picture that do not change from frame to frame (computed once)"""
    if _mc: return _mc[0]
    Wb, Hb = 2 * round(540 * CS["w"] / CS["h"]), 1080; Wm, Hm = Wb * SC, Hb * SC; R = 0.49 * Hm; yy, xx = np.mgrid[0:Hm, 0:Wm].astype(np.float32); yy += 0.5 * (1 - SC); xx += 0.5 * (1 - SC); r = np.hypot(xx - Wm / 2, yy - Hm / 2) / R
    rng = np.random.default_rng(7); shade = np.zeros((Hm, Wm), np.float32)
    for n in range(70):
        big = n < 12; cr = (0.10 + 0.13 * rng.random()) if big else (0.015 + 0.04 * rng.random()); a = rng.random() * 2 * math.pi; d = 0.42 + 0.5 * rng.random()
        cx, cy, rr = Wm / 2 + R * d * math.cos(a), Hm / 2 + R * d * math.sin(a), R * cr
        x0, x1, y0, y1 = max(0, int(cx - rr) - 1), min(Wm, int(cx + rr) + 2), max(0, int(cy - rr) - 1), min(Hm, int(cy + rr) + 2)  # a crater only shades inside its own radius
        q = np.hypot(xx[y0:y1, x0:x1] - cx, yy[y0:y1, x0:x1] - cy) / rr
        shade[y0:y1, x0:x1] = np.maximum(shade[y0:y1, x0:x1], (0.55 if big else 0.7) * np.clip((1 - q) / 0.35, 0, 1))
    shade = np.maximum(shade * np.clip((r - 0.3) / 0.25, 0, 1), 0.8 * np.clip((r - 0.55) / 0.45, 0, 1) ** 2)  # the cap stays flat; the limb darkens
    edge = np.clip((1 - r) * R / (2 * SC), 0, 1)[..., None]
    st = rng.random((Hb, Wb)); stars = ndimage.maximum_filter((st > 0.9992)[..., None] * 150.0, (3, 3, 1))  # the stars are placed on the base grid, so they are the same stars at any size
    stars = np.kron(stars[..., 0], np.ones((SC, SC)))[..., None].astype(np.float32)
    _mc.append((shade, edge, stars)); return _mc[0]
def cam_at(tab, x):
    a, b, u = tab[int(x)], tab[int(x) + 1], x - int(x); return {**a, "pos": [p + (q - p) * u for p, q in zip(a["pos"], b["pos"])], "target": [p + (q - p) * u for p, q in zip(a["target"], b["target"])]}
for k in range(70):
    # the moon is the picture on the monitor; on beat 1 (f14) that picture becomes the Writing room, already moving in
    pic = moon(k) if k < 14 else screen("t1", k - 14)
    # the picture is laid on at the same 8 sub-frame camera positions the render's motion blur used (shutter 0.5)
    put(sum(arr(inset(img("c2", k), pic, cam_at(T["c2"], 2 * k + j / 8), CS["c"], CS["w"], CS["h"])) for j in range(8)) / 8)
cuts.append(i)  # beat 5: the lens has pushed back in until the monitor's picture is the frame; on to the typewriter, the line typed as the lens arrives
SWEEP = [0.06, 0.26, 0.6, 0.94]  # the carriage return: the page is thrown to the right over the last 4 frames and the Beat Lab is behind it
def b3f(k):
    """Beat Lab frame k with the cinema playing on its board: the cinema's 42 run-up frames (cip), then its first 8 (ci)"""
    pic = img("cip", max(0, k - 48)) if k < 90 else img("ci", k - 90)
    return inset(img("b3", k), pic, T["b3"][2 * k], BS["c"], BS["w"], BS["h"])
for k in range(56, 126):
    j = k - 122
    if j < 0: put(img("t1", k)); continue
    acc = np.zeros((H, W, 3)); page = arr(img("t1", k)); back = arr(b3f(44 + j)); prev = SWEEP[j - 1] if j else 0.0
    for s in range(48):  # half the frame's travel (shutter 0.5), sampled finely so the page edge smears instead of stepping
        e = SWEEP[j] + (SWEEP[j] - prev) * 0.5 * s / 48; x = min(W, round(e * W)); fr = back.copy()
        fr[:, max(0, x - 14 * SC):x] *= np.linspace(1, 0.45, 14 * SC)[-(x - max(0, x - 14 * SC)):, None] if x else 1  # the page's shadow on what is behind it
        fr[:, x:] = page[:, :W - x]; acc += fr
    put(acc / 48)
cuts.append(i)  # beat 10 (f140): a ball lands on a Beat Lab pad (f141, f155); level push over the pads into the display board, where the cinema is playing
for k in range(48, 98): put(b3f(k))
cuts.append(i)  # f190: the board's picture is the frame: the Home cinema, up the aisle to the screen, where Banner Rush is playing
for k in range(8, 50): put(img("ci", k))
cuts.append(i)  # f232: the screen is the frame: Banner Rush itself (br.mjs s 49-104 with the game's card tray, _br_comp.py)
for s_ in range(49, 105): put(Image.open(f"{OUT}/br_comp{SUF}/s{s_ + 1:03d}.png").convert("RGB"))
cuts.append(i)  # f288: the Go Stone has come up to the lens (about 75 % of the frame); the same stone, now over the Go board, falls away into the fingers, which set it on beat 22 (f308); then it covers the lens
for k in range(78, 112): put(img("g1", k))
cuts.append(i)  # f322: that black is the inside of the Home door's keyhole: forward, out through it, one rise to paper_close's first frame
for k in range(14, 139): put(Image.open(f"{K1}/f{k:06d}.png").convert("RGB"))
assert i == 447, i
print("cuts at", cuts)
if SC == 1:
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", f"{OUT}/v3/reveal.mp4"])
else:  # the master: h264 high, crf 12, preset slow, bt709 tags
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "12",
                           "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", "-an", f"{OUT}/v3/reveal_{H}p.mp4"])
# the joins: every frame from 6 before to 6 after each, one row per join (first row: the opening, frames 0-12)
rows = [6] + cuts + [440]
strip = Image.new("RGB", (13 * 240 + 12 * 3, len(rows) * 135 + (len(rows) - 1) * 4), (255, 255, 255))
for r, c in enumerate(rows):
    for j in range(13):
        t = Image.open(f"{tmp}/{c - 6 + j:06d}.png").resize((240, 135), Image.LANCZOS)
        ImageDraw.Draw(t).text((5, 3), str(c - 6 + j), fill=(255, 60, 60)); strip.paste(t, (j * 243, r * 139))
strip.save(f"{OUT}/v3/reveal_joins{SUF}.png")
