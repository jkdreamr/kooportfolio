#!/bin/bash
# Encode + QC finals. Usage: film/shots/_encode.sh [WxH] r1 r2 ...   -> film/out/final/<id>.mp4
size=${1:-3840x2160}; shift; mkdir -p film/out/final
for id in "$@"; do
  d=film/out/${id}_${size}_60
  ffmpeg -y -loglevel error -framerate 60 -i $d/f%06d.png -an -c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -r 60 \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv film/out/final/$id.mp4
  probe=$(ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames,color_space,pix_fmt -of csv=p=0 film/out/final/$id.mp4)
  dup=$(md5sum $d/f*.png | awk '{print $1}' | uniq -d | wc -l)
  audio=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 film/out/final/$id.mp4 | wc -l)
  echo "$id pngs=$(ls $d | wc -l) probe=$probe identical_consecutive_pngs=$dup audio_streams=$audio"
done
