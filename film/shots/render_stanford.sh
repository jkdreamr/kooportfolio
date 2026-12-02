#!/bin/bash
# Renders the stanford shots serially (one browser at a time; software GL). Usage: render_stanford.sh <w> <h> <fps> [s12 s13 s11]
# 60 fps renders include the 8 handle frames after each out point. s1 and s2 are one flight rendered in one pass (s12)
# and split at the cut frame.
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
W=$1 H=$2 FPS=$3; shift 3; S=${@:-s12 s13 s11}
R() { node film/harness/render.mjs "$@" --w $W --h $H --fps $FPS; }
for s in $S; do
  D=film/out/${s}_${W}x${H}_${FPS}
  case $s in
  s12) if [ "$FPS" = 60 ]; then CUT=223 TO=343; else CUT=112 TO=168; fi
    R film/shots/s12.mjs --to $TO
    A=film/out/s1_${W}x${H}_${FPS} B=film/out/s2_${W}x${H}_${FPS}; rm -rf $A $B; mkdir -p $A $B
    for f in $D/f*.png; do n=$((10#$(basename $f .png | cut -c2-)))
      [ $n -lt $((CUT + (FPS == 60 ? 8 : 0))) ] && cp $f $A/
      [ $n -ge $CUT ] && cp $f $B/$(printf f%06d.png $((n - CUT))); done;;
  s13) if [ "$FPS" = 60 ]; then TO=110; else TO=54; fi; R film/shots/s13.mjs --to $TO;;
  s11) if [ "$FPS" = 60 ]; then TO=180; else TO=89; fi; R film/shots/s11.mjs --to $TO;;
  esac
done
