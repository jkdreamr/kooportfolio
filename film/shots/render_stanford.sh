#!/bin/bash
# Renders the stanford shots serially (one browser at a time; software GL). Usage: render_stanford.sh <w> <h> <fps> [s12 s12nc s13 s11 s11n s11u]
# 60 fps renders include the 8 handle frames after each out point. s1 and s2 are one flight rendered in one pass (s12)
# and split at the cut frame.
cd "$(dirname "$0")/../.." && export FILM_GL=${FILM_GL:-swiftshader}
# Motion blur: every pass is rendered with SUB sub-frames (default 8) over a 180-degree shutter into film/out/<pass>_WxH_FPS_mb;
# the coach frames of s12 (the first quarter second) get 32, because the coach crosses the lens at 240 px per 30 fps frame;
# the 9 underwater frames get 32 too (thin streaks rising past the lens).
W=$1 H=$2 FPS=$3; shift 3; S=${@:-s12 s13 s11n s11u}; SUB=${SUB:-8}
R() { node film/harness/render.mjs "$@" --w $W --h $H --fps $FPS --shutter 0.5; }
for s in $S; do
  D=film/out/${s}_${W}x${H}_${FPS}_mb
  case $s in
  s12) if [ "$FPS" = 60 ]; then TO=226; else TO=112; fi; R film/shots/s12.mjs --to $((FPS / 4)) --subframes 32 --out $D && R film/shots/s12.mjs --to $TO --subframes $SUB --out $D;;
  s11u) if [ "$FPS" = 60 ]; then R film/shots/s11u.mjs --from 184 --to 202 --subframes $SUB --out $D; else R film/shots/s11u.mjs --from 92 --to 101 --subframes 32 --out $D; fi;;
  s13) if [ "$FPS" = 60 ]; then TO=212; else TO=106; fi; R film/shots/s13.mjs --to $TO --subframes $SUB --out $D;;
  s11|s11n) if [ "$FPS" = 60 ]; then TO=202; else TO=101; fi; R film/shots/$s.mjs --to $TO --subframes $SUB --out $D;;
  esac
done
