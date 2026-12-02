#!/bin/bash
# Renders the stanford shots serially (one browser at a time; software GL). Usage: render_stanford.sh <w> <h> <fps> [shots...]
# 60 fps renders include the 8 handle frames after each out point.
cd "$(dirname "$0")/../.." && export FILM_GL=swiftshader
W=$1 H=$2 FPS=$3; shift 3; S=${@:-s1 s2 s10 s11}
n() { case $1 in s1) echo 223;; s2|s10) echo 112;; s11) echo 111;; esac; }
for s in $S; do
  if [ "$FPS" = 60 ]; then TO=$(( $(n $s) + 8 )) CUT=40; else TO=$(( ($(n $s) + 1) / 2 )) CUT=20; fi
  if [ $s = s10 ]; then
    FILM_PART=a node film/harness/render.mjs film/shots/s10.mjs --w $W --h $H --fps $FPS --to $CUT
    FILM_PART=b node film/harness/render.mjs film/shots/s10.mjs --w $W --h $H --fps $FPS --from $CUT --to $TO
  else node film/harness/render.mjs film/shots/$s.mjs --w $W --h $H --fps $FPS --to $TO; fi
done
