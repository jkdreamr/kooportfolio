#!/bin/bash
# Final renders: frames + 8 handles at 60 fps, one browser per shot. Usage: film/shots/_final.sh [WxH] r1 r2 ...
# A failed shot is retried twice (render.mjs resumes from the frames already on disk).
size=${1:-3840x2160}; shift; w=${size%x*}; h=${size#*x}
for id in "$@"; do
  n=$(node -e "import('./film/shots/$id.mjs').then(m=>console.log(m.default.frames+8))")
  for try in 1 2 3; do
    node film/harness/render.mjs film/shots/$id.mjs --w $w --h $h --fps 60 --to $n >> film/out/$id.final.log 2>&1
    have=$(ls film/out/${id}_${w}x${h}_60/f*.png 2>/dev/null | wc -l); [ "$have" = "$n" ] && break; echo "$id try $try: $have/$n" | tee -a film/out/$id.final.log
  done
  echo "$id $have/$n frames"
done
