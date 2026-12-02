#!/bin/bash
# Contact sheet + sequence preview for the reveal previews. Usage: film/shots/_sheet.sh [suffix=960x540_30] [fps=30]
suf=${1:-960x540_30}; fps=${2:-30}; out=film/out/reveal; mkdir -p $out; rm -f $out/list.txt
IDS="x4 r1 r2 r3 r4 r5"
for id in $IDS; do
  d=film/out/${id}_$suf; n=$(ls $d/f*.png | wc -l)
  # eight evenly spaced frames of each shot (first and last included), one row per shot, timeline order
  i=0; for k in 0 $((n/7)) $((2*n/7)) $((3*n/7)) $((4*n/7)) $((5*n/7)) $((6*n/7)) $((n-1)); do cp $d/$(printf f%06d.png $k) $out/_${id}_$i.png; i=$((i+1)); done
  ffmpeg -y -loglevel error $(for j in 0 1 2 3 4 5 6 7; do echo -i $out/_${id}_$j.png; done) -filter_complex "hstack=inputs=8,scale=3840:-1" $out/_row_$id.png
  ffmpeg -y -loglevel error -framerate $fps -i $d/f%06d.png -c:v libx264 -crf 16 -pix_fmt yuv420p -r $fps $out/_$id.mp4
  echo "file '_$id.mp4'" >> $out/list.txt; echo "$id $n frames"
done
ffmpeg -y -loglevel error $(for id in $IDS; do echo -i $out/_row_$id.png; done) -filter_complex vstack=inputs=6 $out/reveal_contact_sheet.png
ffmpeg -y -loglevel error -f concat -safe 0 -i $out/list.txt -c copy $out/reveal_preview.mp4
ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,nb_frames -of csv=p=0 $out/reveal_preview.mp4
