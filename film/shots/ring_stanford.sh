#!/bin/bash
# Ring chain delivery for stanford (film/RINGS.md, bars 16-21): ONE file film/out/v3/stanford.mp4, 960x540, 30 fps, 279 frames.
# 167 frames of the s1+s2 flight (opens on gold) + 56 of s10 (tower door, vault) + 56 of s11 (day-to-night run, dive
# into the basin). First 2 frames are forced to flat #E0B030 and the last 2 to flat #2A6F8F.
# Usage: ring_stanford.sh [s12 s10 s11]   (renders the named parts, then assembles; no names = assemble only)
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
[ $# -gt 0 ] && bash film/shots/render_stanford.sh 960 540 30 "$@"
T=film/out/v3/_stanford_frames; rm -rf $T; mkdir -p $T; i=0
add() { for n in $(seq $2 $3); do cp $1/$(printf f%06d.png $n) $T/$(printf %04d.png $i) || exit 1; i=$((i + 1)); done; }
add film/out/s12_960x540_30 0 166; add film/out/s10_960x540_30 0 55; add film/out/s11_960x540_30 0 55
[ $i = 279 ] || { echo "frame count $i != 279"; exit 1; }
for n in 0000 0001; do ffmpeg -v error -y -f lavfi -i color=0xE0B030:s=960x540 -frames:v 1 $T/$n.png; done
for n in 0277 0278; do ffmpeg -v error -y -f lavfi -i color=0x2A6F8F:s=960x540 -frames:v 1 $T/$n.png; done
ffmpeg -v error -y -framerate 30 -i $T/%04d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an film/out/v3/stanford.mp4
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames -of csv=p=0 film/out/v3/stanford.mp4
