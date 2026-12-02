#!/bin/bash
# Renders the stanford shots serially (one browser at a time; software GL). Usage: render_stanford.sh <w> <h> <fps> [s12 s12nc s13 s11 s11n s11u]
# 60 fps renders include the 8 handle frames after each out point. s1 and s2 are one flight rendered in one pass (s12)
# and split at the cut frame.
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
W=$1 H=$2 FPS=$3; shift 3; S=${@:-s12 s12nc s13 s11 s11n s11u}
R() { node film/harness/render.mjs "$@" --w $W --h $H --fps $FPS; }
for s in $S; do
  D=film/out/${s}_${W}x${H}_${FPS}
  case $s in
  s12) if [ "$FPS" = 60 ]; then TO=226; else TO=112; fi; R film/shots/s12.mjs --to $TO;;
  s12nc) FILM_CAR=0 R film/shots/s12.mjs --to $((FPS / 4)) --out $D;;   # the entry frames without the coach (matte)
  s11u) if [ "$FPS" = 60 ]; then R film/shots/s11u.mjs --from 184 --to 202; else R film/shots/s11u.mjs --from 92 --to 101; fi;;
  s13) if [ "$FPS" = 60 ]; then TO=228; else TO=114; fi; R film/shots/s13.mjs --to $TO;;
  s11|s11n) if [ "$FPS" = 60 ]; then TO=202; else TO=101; fi; R film/shots/$s.mjs --to $TO;;
  esac
done
