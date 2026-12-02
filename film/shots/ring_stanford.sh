#!/bin/bash
# Delivery for stanford (bars 16-21): ONE file film/out/v3/stanford.mp4, 960x540, 30 fps, 279 frames, straight cuts,
# every frame picture: 112 frames (2 bars) of the tower drop + alley with the pop-up wave (s12), 78 of the Main Quad push with the title (s13),
# 89 of the day-to-night run toward the pond (s11). No blended, forced or repeated frames.
# render.mjs keeps frames that already exist: delete the part folders under film/out before re-rendering a changed shot.
# Usage: ring_stanford.sh [s12 s13 s11]   (renders the named parts, then assembles; no names = assemble only)
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
[ $# -gt 0 ] && bash film/shots/render_stanford.sh 960 540 30 "$@"
T=film/out/v3/_stanford_frames; rm -rf $T; mkdir -p $T; i=0
add() { for n in $(seq $2 $3); do cp $1/$(printf f%06d.png $n) $T/$(printf %04d.png $i) || exit 1; i=$((i + 1)); done; }
add film/out/s12_960x540_30 0 111; add film/out/s13_960x540_30 0 77; add film/out/s11_960x540_30 0 88
[ $i = 279 ] || { echo "frame count $i != 279"; exit 1; }
ffmpeg -v error -y -framerate 30 -i $T/%04d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an film/out/v3/stanford.mp4
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames -of csv=p=0 film/out/v3/stanford.mp4
