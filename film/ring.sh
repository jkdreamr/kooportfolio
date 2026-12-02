#!/bin/bash
# 960x540 30 fps preview of one shot into film/out/v3/<id>; a stalled render is retried from the first missing frame on a fresh page.
# film/ring.sh <id> <30 fps frame count>
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
cd "$(dirname "$0")/.."
id=$1; to=$2; out=film/out/${VER:-v3}/$id; mkdir -p $out
for try in 1 2 3 4 5 6 7 8 9 10; do
  n=$(ls $out | wc -l); [ "$n" -ge "$to" ] && break
  node film/harness/render.mjs film/shots/$id.mjs --w 960 --h 540 --fps 30 --from $n --to $to --out $out > $out.try$try.log 2>&1 &
  pid=$!; last=$(date +%s); n0=$n
  while kill -0 $pid 2>/dev/null; do
    sleep 4; m=$(ls $out | wc -l)
    if [ "$m" != "$n0" ]; then n0=$m; last=$(date +%s); fi
    lim=45; [ "$m" = "$n" ] && lim=$((240 + n * 3))
    if [ $(( $(date +%s) - last )) -gt $lim ]; then echo "$id stall at $m (try $try)"; kill $pid; sleep 3; break; fi
  done
done
echo "$id frames=$(ls $out/*.png | wc -l) of $to"
