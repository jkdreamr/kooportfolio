#!/bin/bash
# Preview render of one shot with a stall watchdog (llvmpipe sometimes hangs on a frame): film/pv.sh <id> [w h fps]
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
cd "$(dirname "$0")/.."
id=$1; w=${2:-960}; h=${3:-540}; fps=${4:-30}
out=film/out/pv/$id
[ -n "$KEEP" ] || rm -rf $out; mkdir -p $out
for try in 1 2 3 4 5 6; do
  node film/harness/render.mjs film/shots/$id.mjs --w $w --h $h --fps $fps --out $out > $out.try$try.log 2>&1 &
  pid=$!; last=$(date +%s); n0=-1
  while kill -0 $pid 2>/dev/null; do
    sleep 5; n=$(ls $out | wc -l)
    if [ "$n" != "$n0" ]; then n0=$n; last=$(date +%s); fi
    lim=$((240 + n * 3)); [ "$n" = 0 ] && lim=600
    if [ $(( $(date +%s) - last )) -gt $lim ]; then echo "stall at $n, retry"; pkill -P $pid; kill $pid; sleep 3; break; fi
  done
  cp $out.try$try.log $out.log; grep -q "^done" $out.log && break; echo "try $try ended without done at $(ls $out | wc -l) frames"
done
n=$(ls $out/*.png | wc -l)
ffmpeg -v error -y -framerate 30 -i $out/f%06d.png -vf "select='not(mod(n\\,8))',scale=480:-1,tile=5x3" -frames:v 1 film/out/pv/$id.sheet.jpg
echo "$id frames=$n $(tail -1 $out.log)"
