#!/bin/bash
# Delivery for stanford (bars 16-21): ONE file film/out/v3/stanford.mp4, 960x540, 30 fps, 279 frames.
# Four passes rendered with sub-frame motion blur (s12 coach + lawn run + title, s13 Main Quad push to the church door,
# s11n run by night, s11u underwater) are composited by comp_stanford.py.
# render.mjs keeps frames that already exist: delete the part folders under film/out before re-rendering a changed shot.
# Usage: ring_stanford.sh [s12 s13 s11n s11u]   (renders the named parts, then assembles; no names = assemble only)
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
[ $# -gt 0 ] && bash film/shots/render_stanford.sh 960 540 30 "$@"
T=film/out/v3/_stanford_frames; rm -rf $T; mkdir -p $T
python3 film/shots/comp_stanford.py $T || exit 1
[ $(ls $T | wc -l) = 279 ] || { echo "frame count != 279"; exit 1; }
ffmpeg -v error -y -framerate 30 -i $T/%04d.png -c:v libx264 -crf 12 -pix_fmt yuv420p -an film/out/v3/stanford.mp4
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames -of csv=p=0 film/out/v3/stanford.mp4
