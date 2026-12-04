#!/bin/bash
# Home 4K master render: six chunks of film/shots/ja.mjs at the split points and sub-frame counts of the approved
# 960x540 delivery (film/homefinal.py CH). Needs the dev server on :5199 (see film/README.md). All chunks start together.
# W/H/OUT override size and output dir, e.g. W=2560 H=1440 OUT=qhd film/home4k.sh
cd "$(dirname "$0")/.."
W=${W:-3840}; H=${H:-2160}; O=film/out/${OUT:-4k}; mkdir -p $O; : > $O/pids
r() { # name from to(exclusive) subframes
  nohup node film/harness/render.mjs film/shots/ja.mjs --w $W --h $H --fps 30 --from $2 --to $3 \
    --subframes $4 --shutter 0.5 --out $O/$1 > $O/$1.log 2>&1 &
  echo "$1 $!" >> $O/pids
}
r b0 0 48 8
r e1 48 129 8
r e2 129 209 8
r e3 209 288 8
r h2 288 656 8
r b16e 656 670 16
