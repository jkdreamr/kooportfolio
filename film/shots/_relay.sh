#!/bin/bash
# Assemble the timeline shots r3 and r4 from the four relay renders (r1, r2, r3a, r3b). No frame is re-rendered:
#   r3 (111 f) = r3a f0-55 (Beat Lab push) + r3b f0-54 (plumb drop over the Go board)
#   r4 (112 f) = the four rooms again, one beat each, as two half-beat fragments of the same straight paths with the
#                time between them skipped (frame ranges at 60 fps, end exclusive):
#                r1 70-84, 98-112 | r2 70-84, 98-112 | r3a 14-28, 42-56 | r3b 14-28, 40-54
# Usage: film/shots/_relay.sh [suffix=960x540_30] [fps=30]   -> film/out/r3_<suffix>, film/out/r4_<suffix>
suf=${1:-960x540_30}; fps=${2:-30}; k=$((60 / fps))
put() { # put <out dir> <src id> <from60> <to60>
  for ((f = $3 / k; f < ($4 + k - 1) / k; f++)); do cp film/out/$2_$suf/$(printf f%06d.png $f) $1/$(printf f%06d.png $i); i=$((i + 1)); done
}
o=film/out/r3_$suf; rm -rf $o; mkdir -p $o; i=0; put $o r3a 0 56; put $o r3b 0 55; echo "r3 $i frames"
o=film/out/r4_$suf; rm -rf $o; mkdir -p $o; i=0
put $o r1 70 84; put $o r1 98 112; put $o r2 70 84; put $o r2 98 112; put $o r3a 14 28; put $o r3a 42 56; put $o r3b 14 28; put $o r3b 40 54; echo "r4 $i frames"
