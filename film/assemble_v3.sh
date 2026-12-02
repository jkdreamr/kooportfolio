#!/usr/bin/env bash
# Ring chain cut: joins film/RINGS.md deliveries as-is and lays the music under them.
#   film/assemble_v3.sh <dir with <segment>.mp4> <music.wav> <out.mp4>
set -euo pipefail
dir=$1; music=$2; out=$3
segs=(paper_open:223 home:670 stanford:279 sports:391 ksig:223 korea-day:279 korea-night:391 reveal:391 paper_close:279)
in=(); f=""; i=0
for s in "${segs[@]}"; do
  id=${s%%:*}; n=${s##*:}
  if [ -f "$dir/$id.mp4" ]; then in+=(-i "$dir/$id.mp4"); f+="[$i:v]scale=960:540,setsar=1,fps=30,trim=end_frame=$n,tpad=stop_mode=clone:stop=$n,trim=end_frame=$n,setpts=PTS-STARTPTS[v$i];"
  else echo "missing $id" >&2; in+=(-f lavfi -i "color=c=black:s=960x540:r=30"); f+="[$i:v]drawtext=text='$id':fontcolor=white:fontsize=60:x=(w-tw)/2:y=(h-th)/2,trim=end_frame=$n,setpts=PTS-STARTPTS[v$i];"; fi
  i=$((i+1))
done
for j in $(seq 0 $((i-1))); do f+="[v$j]"; done
f+="concat=n=$i:v=1:a=0[v]"
ffmpeg -y -loglevel error "${in[@]}" -i "$music" -filter_complex "$f" -map "[v]" -map "$i:a" -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a aac -b:a 256k -shortest "$out"
ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$out"
