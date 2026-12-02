#!/bin/bash
# r4 is two renders (Go room, then the island street to the doorknob: separate scenes in the app) joined at frame 72 of 112.
# Usage: film/shots/_r4.sh [suffix=960x540_30]   -> film/out/r4_<suffix>/f%06d.png
suf=${1:-960x540_30}; out=film/out/r4_$suf; rm -rf $out; mkdir -p $out; i=0
for d in film/out/r4a_$suf film/out/r4b_$suf; do for f in $(ls $d/f*.png | sort); do cp $f $out/$(printf f%06d.png $i); i=$((i+1)); done; done
echo "r4 $i frames"
