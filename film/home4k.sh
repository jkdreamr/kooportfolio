#!/bin/bash
# Home 4K master render: six chunks of film/shots/ja.mjs at the split points and sub-frame counts of the approved
# 960x540 delivery (film/homefinal.py CH). Needs the dev server on :5199 (see film/README.md). All chunks start together.
# K/OUT override the buffer scale and output dir, e.g. K=2 OUT=hd film/home4k.sh (1920x1080)
cd "$(dirname "$0")/.."
# The page is laid out at the approved cut's 960x540 and only the drawing buffer is scaled (see film/4K_home.md).
K=${K:-4}; O=film/out/${OUT:-4ks}; mkdir -p $O; : > $O/pids
r() { # name from to(exclusive) subframes
  nohup node film/harness/render.mjs film/shots/ja.mjs --w 960 --h 540 --scale $K --fps 30 --from $2 --to $3 \
    --subframes $4 --shutter 0.5 --out $O/$1 > $O/$1.log 2>&1 &
  echo "$1 $!" >> $O/pids
}
# e1, e2 and e3 start one frame early, as the approved chunks did: the site places its cloud ring from the camera of the
# previously drawn frame, so the first sub-frame a chunk draws carries a ghost cloud. home4k.py ignores that extra frame.
r b0 0 48 8
r e1 47 129 8
r e2 128 209 8
r e3 208 288 8
r h2 288 656 8
r b16e 656 670 16
