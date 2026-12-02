#!/bin/bash
# 960x540 60 fps frame sequence of one shot for assembly: timeline frames + 8 tail handles, into film/out/seq60/<id>.
# film/seq.sh <id> <timeline frames> [from]   (a stalled render is retried from the first missing frame on a fresh page)
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
cd "$(dirname "$0")/.."
id=$1; to=$(($2 + 8)); out=film/out/seq60/$id; mkdir -p $out
for try in 1 2 3 4 5 6 7 8; do
  n=$(ls $out | wc -l); [ "$n" -ge "$to" ] && break
  node film/harness/render.mjs film/shots/$id.mjs --w 960 --h 540 --fps 60 --from $n --to $to --out $out > $out.try$try.log 2>&1 &
  pid=$!; last=$(date +%s); n0=-1
  while kill -0 $pid 2>/dev/null; do
    sleep 5; n=$(ls $out | wc -l)
    if [ "$n" != "$n0" ]; then n0=$n; last=$(date +%s); fi
    lim=$((240 + n * 2)); [ "$n" = 0 ] && lim=600
    if [ $(( $(date +%s) - last )) -gt $lim ]; then echo "$id stall at $n, retry"; pkill -P $pid; kill $pid; sleep 3; break; fi
  done
done
echo "$id frames=$(ls $out/*.png | wc -l) of $to"
