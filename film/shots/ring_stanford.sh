#!/bin/bash
# Delivery for stanford (bars 16-21): ONE file film/out/v3/stanford.mp4, 960x540, 30 fps, 279 frames.
# Four passes rendered with sub-frame motion blur (s12 coach + lawn run + title, s13 Main Quad push to the church door,
# s11n run by night, s11u underwater) are composited by comp_stanford.py.
# render.mjs keeps frames that already exist: delete the part folders under film/out before re-rendering a changed shot.
# Usage: ring_stanford.sh [s12 s13 s11n s11u]   (renders the named parts, then assembles; no names = assemble only)
cd "$(dirname "$0")/../.." && export FILM_GL=${FILM_GL:-swiftshader}
# 4K: W=3840 H=2160 FILM_GL=gpu ring_stanford.sh [parts]  ->  film/out/v3/stanford_4k.mp4 (H.264 High, CRF 12, preset slow, BT.709 tagged).
W=${W:-960} H=${H:-540}
[ $# -gt 0 ] && bash film/shots/render_stanford.sh $W $H 30 "$@"
if [ $W = 960 ]; then T=film/out/v3/_stanford_frames O=film/out/v3/stanford.mp4; else T=film/out/v3/_stanford_frames_${W}x$H O=film/out/v3/stanford_4k.mp4; fi
rm -rf $T; mkdir -p $T
if [ $W = 960 ]; then python3 film/shots/comp_stanford.py $T || exit 1
else for j in 0 1 2 3 4 5 6 7; do COMP_ONLY=$(seq -s, $j 8 278) python3 film/shots/comp_stanford.py $T $W $H & done; wait; fi   # 8 interleaved workers: a 4K frame takes about 3 s to composite and save
[ $(ls $T | wc -l) = 279 ] || { echo "frame count != 279"; exit 1; }
if [ $W = 960 ]; then ffmpeg -v error -y -framerate 30 -i $T/%04d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an $O
else ffmpeg -v error -y -framerate 30 -i $T/%04d.png -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -profile:v high -preset slow -crf 12 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart -an $O; fi
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames -of csv=p=0 $O
