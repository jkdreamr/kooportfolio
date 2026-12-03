#!/usr/bin/env python3
"""Reveal v7: film/out/v3/reveal.mp4 (391 f, 960x540, 30 fps) from the 30-fps frames (MB=_mb8: motion-blurred renders).
  c2 42  opens on the moon's cream (244,241,234) filling the frame; straight back (the film's one pull-back): it is the
         picture on a Cognition monitor. On beat 1 the picture becomes the Writing room
  t1 98  that picture is the frame: forward to the typewriter, the essay line typed as the lens arrives and held
  b3 42  Beat Lab: level push over the pads, a ball landing on the first and last frame's beat
  g1 70  Go: plumb drop, the hand sets the stone on beat 17 and it covers the lens
  kh 139 that black is the inside of the Home door's keyhole: out through it, forward, and one rise over Home onto
         paper_close's first frame (site flight table index 95, hour 19.2)
Film-only work done here, on the flat picture: the monitor's picture in c2 (an axis-aligned inset placed from the camera table)."""
import glob, json, math, os, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
OUT = os.path.join(os.path.dirname(__file__), "..", "out")
T = json.load(open(f"{OUT}/v5tables.json"))
W, H, F = 960, 540, 270 / math.tan(math.radians(25))
tmp = f"{OUT}/v5tmp"; os.makedirs(tmp, exist_ok=True); os.makedirs(f"{OUT}/v3", exist_ok=True)
for f in glob.glob(f"{tmp}/*.png"): os.remove(f)
MB = os.environ.get("MB", "_mb8")  # motion-blurred renders (render.mjs --subframes 8)
img = lambda sid, k: Image.open(f"{OUT}/{sid}_960x540_30{MB}/f{k:06d}.png").convert("RGB")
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

CS = T["c2_screen"]; CS2 = T["c2_screen2"]; BS = T["b3_screen"]
i = 0; cuts = []
def put(im):
    global i
    (im if isinstance(im, Image.Image) else Image.fromarray(np.clip(im, 0, 255).round().astype(np.uint8))).save(f"{tmp}/{i:06d}.png"); i += 1
def screen(sid, k):
    """a shot's frame k as the picture on a 2.39 x 0.99 m monitor: the shot itself full height, its 3x-wide pass at the sides"""
    cw = 540 * CS["w"] / CS["h"]
    scr = img(sid + "_w", k).crop((480 - cw / 6, 270 - 90, 480 + cw / 6, 270 + 90)).resize((round(cw), 540), Image.BICUBIC)
    scr.paste(img(sid, k), ((scr.width - 960) // 2, 0)); return scr
def on_screen(cam, sc, x, y):
    """where pixel (x, y) of a shot's frame lands when that frame is the picture on monitor sc"""
    x0, y0 = project(cam, [sc["c"][0] - sc["w"] / 2, sc["c"][1] + sc["h"] / 2, sc["c"][2]]); x1, y1 = project(cam, [sc["c"][0] + sc["w"] / 2, sc["c"][1] - sc["h"] / 2, sc["c"][2]])
    cw = 540 * sc["w"] / sc["h"]; return x0 + (x + (cw - 960) / 2) / cw * (x1 - x0), y0 + y / 540 * (y1 - y0)
K1 = os.environ.get("K1DIR", f"/home/ubuntu/wt-home/film/out/kh_960x540_30{MB}")  # kh.mjs renders in a film/s-home checkout (shots/local/README.md)
MOON = Image.new("RGB", (round(540 * CS["w"] / CS["h"]), 540), (244, 241, 234))  # Korea night ends on the moon filling the frame: its material colour
for k in range(70):
    # the moon is the picture on the monitor; on beat 1 (f14) that picture becomes the Writing room, already moving in
    put(inset(img("c2", k), MOON if k < 14 else screen("t1", k - 14), T["c2"][2 * k], CS["c"], CS["w"], CS["h"]))
cuts.append(i)  # beat 5: the lens has pushed back in until the monitor's picture is the frame; on to the typewriter, the line typed as the lens arrives
for k in range(56, 126): put(img("t1", k))
cuts.append(i)  # beat 10: a ball lands on a Beat Lab pad; level push over the pads into the display board, where the Go drop is playing
for k in range(48, 104): put(inset(img("b3", k), img("g1", round((k - 48) * 41 / 55)), T["b3"][2 * k], BS["c"], BS["w"], BS["h"]))
cuts.append(i)  # beat 14: the board's picture is the frame: plumb drop on the Go board; the hand sets the stone on beat 18 and it covers the lens
for k in range(42, 112): put(img("g1", k))
cuts.append(i)  # that black is the inside of the Home door's keyhole: forward, out through it, one rise to paper_close's first frame
for k in range(14, 139): put(Image.open(f"{K1}/f{k:06d}.png").convert("RGB"))
assert i == 391, i
print("cuts at", cuts)
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%06d.png", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", f"{OUT}/v3/reveal.mp4"])
# the joins: every frame from 6 before to 6 after each, one row per join (first row: the opening, frames 0-12)
rows = [6] + cuts + [384]
strip = Image.new("RGB", (13 * 240 + 12 * 3, len(rows) * 135 + (len(rows) - 1) * 4), (255, 255, 255))
for r, c in enumerate(rows):
    for j in range(13):
        t = Image.open(f"{tmp}/{c - 6 + j:06d}.png").resize((240, 135), Image.LANCZOS)
        ImageDraw.Draw(t).text((5, 3), str(c - 6 + j), fill=(255, 60, 60)); strip.paste(t, (j * 243, r * 139))
strip.save(f"{OUT}/v3/reveal_joins.png")
