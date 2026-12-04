#!/bin/bash
# usage: run_nat.sh <target natural clock> <out dir> <w> <h> <from> <to>   (retries the load until the unpinned ambient clock at frame 0 equals the target)
export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH
T=$1; OUT=$2; W=$3; H=$4; A=$5; B=$6; cd ~/repos/koo-home
FPS=(1.7 1.75 1.7 1.8 1.7 1.6 1.7 2.2 1.5 2 1.8 1.7 2 1.6 1.9 2 1.7 1.5 2 1.8)
for n in $(seq 0 19); do
  LOG=~/filmlogs/nat_$(basename $OUT)_$n.log
  FILM_LOAD_FPS=${FPS[$n]} HCLOCK0=${HCLOCK0:-45.10} FILM_GL=gpu node film/harness/render.mjs film/shots/ja.mjs --w $W --h $H --fps 30 --from $A --to $B --subframes 8 --shutter 0.5 --out $OUT > $LOG 2>&1 &
  P=$!
  while kill -0 $P 2>/dev/null && ! grep -q "HCLOCK0 frame 0 was" $LOG; do sleep 1; done
  V=$(grep -o "was [0-9.]*" $LOG | cut -d' ' -f2); echo "try $n fps ${FPS[$n]} natural $V"
  if [ -n "$V" ] && python3 -c "import sys; sys.exit(0 if abs($V-$T)<=0.012 else 1)"; then wait $P; echo finished; exit 0; fi
  kill $P; wait $P 2>/dev/null
done
echo "no load reached $T"; exit 1
