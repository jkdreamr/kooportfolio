#!/bin/bash
# paper.sh open|close PLATEDIR [OUT.mp4]  -- lay the site-speed real rip (key takes k0/k1 of film/shots/rip.mjs) over any
# 960x540 PNG plate (f%06d.png). Swap the plate by passing another directory; the rip is never re-rendered.
#   open : 223 frames, rip forward from frame 0 at the site's own speed (paper gone ~frame 46), then the plain plate.
#   close: 279 frames (plate needs 249): plain plate 0-202, the same rip reversed at site speed 203-248, locked page 249-278
#          with one soft light band crossing it left to right (frames 251-274, film-only, drawn in rip.py).
# env RIP = directory holding k0/ and k1/ (default ~/film-prod/rip).
set -e
here=$(cd "$(dirname "$0")" && pwd); RIP=${RIP:-$HOME/film-prod/rip}; kind=$1; plate=$2
out=${3:-$here/../out/v3/paper_$kind.mp4}; tmp=$(mktemp -d)
if [ "$kind" = open ]; then python3 "$here/rip.py" "$RIP/k0" "$RIP/k1" "$plate" "$tmp" 223
else python3 "$here/rip.py" "$RIP/k0" "$RIP/k1" "$plate" "$tmp" 279 --reverse --start 30 --sweep 251; fi
ffmpeg -v error -y -framerate 30 -i "$tmp/f%06d.png" -c:v libx264 -crf 12 -pix_fmt yuv420p -an "$out"
rm -rf "$tmp"; ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames,width,height -of csv=p=0 "$out"
