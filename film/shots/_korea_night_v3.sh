#!/bin/bash
# Assemble film/out/v3/korea-night.mp4 for the ring chain (film/RINGS.md): 391 frames, 960x540, 30 fps.
# Expects the 960x540 30 fps frames of each shot under film/out/v4/ (render.mjs --w 960 --h 540 --fps 30):
#   j4 64, first 62 used (lantern pull-out + plaza run + walker), j5 100, ring_tunnel 48 (+ its last black frame
#   held 2 more), j6 112, ring_moon 67.
# Grade: the lantern and moon props render a little off their hex (engine output transform), so their pixels are
# set to the exact join colours; the first 2 frames are flat #FF7A1A and the last 2 flat #F4F1EA. The tunnel
# mouth's fill renders as (0,8,33) under the station's lighting and is keyed to #000000.
cd "$(dirname "$0")/../out" || exit 1
rm -rf v3/seq; mkdir -p v3/seq; n=0
add(){ for i in $(seq 0 $(($2-1))); do cp $1/$(printf f%06d.png $i) v3/seq/$(printf s%04d.png $n) || exit 1; n=$((n+1)); done; }
hold(){ for i in $(seq $1); do cp v3/seq/$(printf s%04d.png $((n-1))) v3/seq/$(printf s%04d.png $n); n=$((n+1)); done; }
add v4/j4 62; add v4/j5 100; add v4/ring_tunnel 48; hold 2; add v4/j6 112; add v4/ring_moon 67
[ $n = 391 ] || { echo "frame count $n"; exit 1; }
python3 - <<'PY'
import numpy as np
from PIL import Image
IN, OUT = (255, 122, 26), (244, 241, 234)
for i in range(391):
    p = f"v3/seq/s{i:04d}.png"
    if i < 2: Image.new("RGB", (960, 540), IN).save(p); continue
    if i >= 389: Image.new("RGB", (960, 540), OUT).save(p); continue
    if 162 <= i < 212:
        a = np.array(Image.open(p).convert("RGB")); r, g, b = (a[..., c].astype(int) for c in range(3))
        a[(r <= 4) & (g >= 4) & (g <= 15) & (b >= 28) & (b <= 38)] = 0; Image.fromarray(a).save(p)
    if i < 52 or i >= 324:
        a = np.array(Image.open(p).convert("RGB")); r, g, b = (a[..., c].astype(int) for c in range(3))
        if i < 52: m, col = (r > 225) & (g > 115) & (g < 180) & (b < 75), IN
        else: m, col = (r > 205) & (g > 200) & (b > 195) & (abs(r - g) < 10) & (r >= b), OUT
        a[m] = col; Image.fromarray(a).save(p)
PY
ffmpeg -v error -y -framerate 30 -i v3/seq/s%04d.png -vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bitexact,format=yuv420p" \
  -c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -r 30 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an v3/korea-night.mp4
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,r_frame_rate,nb_read_frames,pix_fmt -of csv=p=0 v3/korea-night.mp4
