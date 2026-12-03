#!/bin/bash
# paper.sh open|close PLATEDIR [OUT.mp4]  -- lay the site-speed real rip (key takes k0/k1 of film/shots/rip.mjs) over any
# 960x540 PNG plate (f%06d.png). Swap the plate by passing another directory; the rip is never re-rendered.
#   open : 223 frames, rip forward from frame 0 at the site's own speed (paper gone ~frame 46), then the plain plate.
#   close: 279 frames (plate needs 112): plate 0-65, the same rip reversed at site speed 66-110 (take k0n/k1n: nav hidden),
#          healed on frame 111, then the pop-up end card (card2.py over the page rasters cardA2/B2/D2 and the real-model
#          key sprites of film/shots/spr.mjs) through 278. k0mc/k1mc: the 1/32-speed takes averaged to a half-frame shutter.
# env RIP = directory holding k0/ and k1/ (default ~/film-prod/rip).
set -e
here=$(cd "$(dirname "$0")" && pwd); RIP=${RIP:-$HOME/film-prod/rip}; kind=$1; plate=$2
out=${3:-$here/../out/v3/paper_$kind.mp4}; tmp=$(mktemp -d)
if [ "$kind" = open ]; then python3 "$here/rip.py" "$RIP/k0" "$RIP/k1" "$plate" "$tmp" 223
else python3 "$here/rip.py" "$RIP/${K0:-k0mc}" "$RIP/${K1:-k1mc}" "$plate" "$tmp" 279 --reverse --start 167
  BALLDIR=${BALLDIR:-$HOME/film-prod/spr4/f} SUB=${SUB:-16} python3 "$here/card2.py" "$tmp" "$RIP/cardA2/f000000.png" "$RIP/cardB2/f000000.png" "$RIP/cardD2/f000000.png" "$RIP/cardB2/meta.json" "${SPR:-$HOME/film-prod/sprF}"; fi
ffmpeg -v error -y -framerate 30 -i "$tmp/f%06d.png" -c:v libx264 -crf 12 -pix_fmt yuv420p -an "$out"
rm -rf "$tmp"; ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames,width,height -of csv=p=0 "$out"
