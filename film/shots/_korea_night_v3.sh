#!/bin/bash
# Assemble film/out/v3/korea-night.mp4: 391 frames, 960x540, 30 fps, three shots joined by two straight cuts.
# Expects the 960x540 30 fps frames of each shot under film/out/v7/ (render.mjs --w 960 --h 540 --fps 30).
# Cuts: x2 140 (0-139, the descent to the subway entrance with the day-to-night time-lapse),
#   j5 its last 83 of 100 (140-222, station stair to the dark track wall), j6 its last 168 of 171 (223-390).
# No grading, no flat-colour frames, no held or blended frames. Then prints ffmpeg's scene-change score for
# every frame above 0.25 (only the two cuts, frames 140 and 223, may appear).
cd "$(dirname "$0")/../out" || exit 1
rm -rf v3/seq; mkdir -p v3/seq; n=0
add(){ for i in $(seq ${3:-0} $((${3:-0}+$2-1))); do cp $1/$(printf f%06d.png $i) v3/seq/$(printf s%04d.png $n) || exit 1; n=$((n+1)); done; }
add v7/x2 140; add v7/j5 83 17; add v7/j6 168 3
[ $n = 391 ] || { echo "frame count $n"; exit 1; }
ffmpeg -v error -y -framerate 30 -i v3/seq/s%04d.png -vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bitexact,format=yuv420p" \
  -c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -r 30 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an v3/korea-night.mp4
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,r_frame_rate,nb_read_frames,pix_fmt -of csv=p=0 v3/korea-night.mp4
ffmpeg -v error -i v3/korea-night.mp4 -vf "select='gte(scene,0)',metadata=print:file=-" -an -f null - | awk '/pts_time/{split($3,a,":"); f=int(a[2]*30+0.5)} /scene_score/{split($1,b,"="); if (b[2]>0.25) print "scene", f, b[2]}'
