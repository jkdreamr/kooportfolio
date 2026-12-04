#!/bin/bash
# sports_4k.sh [take ...] : render the sports section's eight takes at 3840x2160 into film/out/takes4k (see film/4K_sports.md).
# Same shots, frames, sub-frames and shutter (0.5, the default) as the approved 960x540 takes in film/out/takes. One take
# at a time: a shot's setup plays the game in real time, and a loaded machine changes where it lands.
# Every take's setup runs in a 960x540 viewport (--setupw/--setuph) and the page is resized for the frames.
# RW/RH: output size (default 3840x2160). FILM_GL is passed through to the harness.
cd "$(dirname "$0")/../.."; mkdir -p film/out/takes4k film/out/logs
W=${RW:-3840}; H=${RH:-2160}
take() { # take <name> <shot> <sub-frames> <FILM_FRAMES|-> [extra harness args]
  local F=$4; [ "$F" = "-" ] && F=""
  FILM_FRAMES=$F node film/harness/render.mjs film/shots/$2.mjs --w $W --h $H --setupw 960 --setuph 540 --fps 30 --subframes $3 --out film/out/takes4k/$1 "${@:5}" > film/out/logs/4k_$1.log 2>&1
  local rc=$?; echo "$1 $(ls film/out/takes4k/$1 2>/dev/null | wc -l) frames rc $rc"
}
hole() { # the hole take replays the approved putt (film/shots/g8_approved.json); retried until the setup's putt is on the approved pin
  for k in 1 2 3 4 5 6 7 8; do
    FILM_G8_REPLAY=film/shots/g8_approved.json take g8L g8 16 - --expect "pin [5,1,-304]"
    grep -aq "pin \[5,1,-304\]" film/out/logs/4k_g8L.log && break
  done
}
for t in ${@:-s9M s5M s6M s3M s7M w8M r7M g8L}; do
  case $t in
    s3M) take s3M s3n 8 166 ;;   # rowing     83 frames
    s5M) take s5M s5 8 - ;;      # skate      56
    s6M) take s6M s6 8 112 ;;    # badminton  56
    s9M) take s9M s9 16 - ;;     # football   56
    w8M) take w8M w8 16 - ;;     # gym        56
    s7M) take s7M s7 16 136 ;;   # golf drive 68 (12-67 used)
    g8L) hole ;;                 # golf hole  28
    r7M) take r7M r7 16 116 ;;   # basketball 58 (2-57 used)
  esac
done
