#!/bin/bash
# Ring chain delivery for stanford (film/RINGS.md, bars 16-21): ONE file film/out/v3/stanford.mp4, 960x540, 30 fps, 279 frames.
# 165 frames of the s1+s2 flight (opens on gold, ends in the dark round arch) + 59 of s10 (tower door, vault, gold disc) + 55 of s11 (day-to-night run, dive
# into the basin). First 2 frames are forced to flat #E0B030 and the last 2 to flat #2A6F8F.
# render.mjs keeps frames that already exist: delete the part folders under film/out before re-rendering a changed shot.
# Usage: ring_stanford.sh [s12 s10 s11]   (renders the named parts, then assembles; no names = assemble only)
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
[ $# -gt 0 ] && bash film/shots/render_stanford.sh 960 540 30 "$@"
T=film/out/v3/_stanford_frames; rm -rf $T; mkdir -p $T; i=0
add() { for n in $(seq $2 $3); do cp $1/$(printf f%06d.png $n) $T/$(printf %04d.png $i) || exit 1; i=$((i + 1)); done; }
add film/out/s12_960x540_30 0 164; add film/out/s10_960x540_30 1 59; add film/out/s11_960x540_30 0 54
[ $i = 279 ] || { echo "frame count $i != 279"; exit 1; }
# The water cover is tinted in-engine to come out within 1 level of the join colour; frames 274-276 (flat cover) step the rest of the way.
python3 - "$T" <<'PY'
import sys, numpy as np
from PIL import Image
T = sys.argv[1]; want = np.array([0x2A, 0x6F, 0x8F], float)
def flat(n, rgb): Image.new("RGB", (960, 540), rgb).save(f"{T}/{n:04d}.png")   # written as RGB: lavfi's colour source is off by up to 4 levels
flat(0, (0xE0, 0xB0, 0x30)); flat(1, (0xE0, 0xB0, 0x30)); flat(277, (0x2A, 0x6F, 0x8F)); flat(278, (0x2A, 0x6F, 0x8F))
for n, u in ((274, 0.25), (275, 0.5), (276, 0.75)):
    a = np.asarray(Image.open(f"{T}/{n:04d}.png").convert("RGB")).astype(float)
    if a.std(axis=(0, 1)).max() > 6: continue   # still the dive, not yet the flat cover
    Image.fromarray((a + (want - a) * u).round().astype(np.uint8)).save(f"{T}/{n:04d}.png")
PY
[ $? = 0 ] || exit 1
ffmpeg -v error -y -framerate 30 -i $T/%04d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an film/out/v3/stanford.mp4
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames -of csv=p=0 film/out/v3/stanford.mp4
