#!/bin/bash
# Render the locked 503-frame korea-night section at 3840x2160 into film/out/m4k/<shot>, split where the approved
# 960x540 render was split. Each chunk is retried until every frame of it exists. Then run _korea_night_4k.sh.
#   _korea_night_4k_render.sh            all chunks, JOBS at a time (default 3; a 4K page needs about 4 GB)
#   _korea_night_4k_render.sh j6 42 84   one chunk
cd "$(dirname "$0")/../.." || exit 1
W=${W:-3840}; H=${H:-2160}
chunk() { # shot from to [J6_GAP]
  local o=film/out/m4k/$1 try i miss
  for try in 1 2 3 4 5; do
    miss=0; for i in $(seq $2 $(($3-1))); do [ -f "$o/$(printf f%06d.png "$i")" ] || miss=1; done
    [ "$miss" = 0 ] && return 0
    J6_GAP=${4:-0} node film/harness/render.mjs film/shots/$1.mjs --w $W --h $H --fps 30 --subframes 8 --from $2 --to $3 --out $o
  done; return 1
}
gap() { case "$1 $2" in "j6 0") echo 0.45;; "j6 42") echo 0.857;; "j6 84") echo 0.6;; *) echo 0;; esac; }
if [ -n "$1" ]; then chunk $1 $2 $3 $(gap $1 $2); exit; fi
mkdir -p film/out/m4k/log
printf '%s\n' "x2 0 20" "x2 20 42" "x2 42 66" "x2 66 90" "x2 90 110" "x2 110 128" "j5 10 220" "j6 0 42" "j6 42 84" "j6 84 125" "j6 125 166" |
  xargs -P ${JOBS:-3} -I{} bash -c 'set -- {}; "$0" $1 $2 $3 > film/out/m4k/log/$1_$2.log 2>&1' "$0"
