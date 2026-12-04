#!/bin/bash
# The five render jobs of the stanford master, as run for the 3840x2160 master (software GL, 8 cores, all in parallel).
# Usage: master_render_stanford.sh W H PASSDIR     (needs `npm run dev -- --port 5199` running; node on PATH)
# Same shots, sub-frames and shutter as render_stanford.sh; s12 is split so the jobs fit the cores:
#   s12 0-6     32 sub-frames (coach)          own job
#   s12 7-55     8 sub-frames                  own job; steps frames 0-6 unrecorded first, so the world is as in one run
#   s12 56-111   8 sub-frames                  own job, --from 56 (render.mjs pre-rolls 30 frames, 26-55, unrecorded)
#   s13 0-105    8, s11n 0-100  8, s11u 92-100  32 (--from 92, 30 frames of pre-roll)
# The low-res s12 was also made in more than one run with a join at 56. Ambient life is not pinned to a clock or seed.
cd "$(dirname "$0")/../.." && export FILM_GL=${FILM_GL:-swiftshader}
W=$1 H=$2 P=$(realpath -m "$3"); mkdir -p $P/s12 $P/s13 $P/s11n $P/s11u $P/_s12b $P/logs
R() { n=$1 s=$2; shift 2; node film/harness/render.mjs film/shots/$s.mjs --w $W --h $H --fps 30 --shutter 0.5 "$@" > $P/logs/$n.log 2>&1; }
R s12a s12 --subframes 32 --to 7 --out $P/s12 &
( for i in 0 1 2 3 4 5 6; do : > $P/_s12b/f00000$i.png; done   # empty stand-ins: render.mjs steps these frames but does not record them
  R s12b s12 --subframes 8 --to 56 --out $P/_s12b; find $P/_s12b -name 'f*.png' -size +0 -exec mv {} $P/s12/ \; ) &
R s12c s12 --subframes 8 --from 56 --to 112 --out $P/s12 &
R s13 s13 --subframes 8 --to 106 --out $P/s13 &
R s11n s11n --subframes 8 --to 101 --out $P/s11n &
R s11u s11u --subframes 32 --from 92 --to 101 --out $P/s11u &
wait; for s in s12:112 s13:106 s11n:101 s11u:9; do echo ${s%:*} $(find $P/${s%:*} -name 'f*.png' -size +0 | wc -l) of ${s#*:}; done
