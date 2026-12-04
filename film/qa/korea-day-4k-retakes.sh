#!/bin/bash
# korea-day 4K: retakes of j2 frames 0..5 (film frames 56..61, the wing wipe). Run from film/.
# The jet's strobe lights and wing vapour (src/game/world/JetFlight.tsx) keep their own clock, carry and random
# sequence, which advance in real time before the harness freezes time, so these frames differ on every run.
# Each retake is a full j2 start (same command as the main render, --to 6). Stop with `touch out/k4/stop`.
N=${1:-40}
for i in $(seq 1 $N); do
  [ -f out/k4/stop ] && break
  FILM_GL=${FILM_GL:-swiftshader} node harness/render.mjs shots/j2.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --shutter 0.5 --to 6 --out out/k4/rr_$i > out/k4/rr_$i.log 2>&1
done
