#!/bin/bash
# wd.sh OUTDIR TO STALL_SECS -- cmd... ; reruns cmd with --from <next missing> until TO frames exist; kills on stall
out=$1; to=$2; stall=$3; shift 4
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
while :; do
  n=$(ls $out 2>/dev/null | wc -l); [ $n -ge $to ] && break
  "$@" --from $n --to $to --out $out >> $out/../wd.log 2>&1 &
  pid=$!; last=$n; lt=$(date +%s); first=1
  while kill -0 $pid 2>/dev/null; do
    sleep 5; m=$(ls $out | wc -l)
    if [ $m -ne $last ]; then last=$m; lt=$(date +%s); first=0; fi
    lim=$stall; [ $first = 1 ] && lim=5400
    if [ $(( $(date +%s) - lt )) -gt $lim ]; then echo "WD kill at $m" >> $out/../wd.log; pkill -P $pid; kill $pid; sleep 3; break; fi
  done
done
echo WD-DONE >> $out/../wd.log
