#!/bin/bash
# Assemble film/out/m4k/korea-night-4k.mp4: the locked 503-frame section (_korea_night_v4.sh) at 3840x2160.
# Same shots, same frame ranges, same join, no grading; frames under film/out/m4k/<shot>, rendered with
#   node film/harness/render.mjs film/shots/<shot>.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --from A --to B
# split where the 960x540 render was split:
#   x2  0-20 20-42 42-66 66-90 90-110 110-128
#   j5  one run (its stair frames 10-31 are the sleeved-rail frames the low-res cut took from a second run, j5b)
#   j6  0-42 (J6_GAP=0.45)  42-84 (J6_GAP=0.857)  84-125 (J6_GAP=0.6)  125-166
# J6_GAP pins the site clock of each j6 run to what the approved low-res run had (see j6.mjs).
JOIN=127
cd "$(dirname "$0")/../out/m4k" || exit 1
rm -rf seq; mkdir -p seq
n=0
add() { for i in $(seq ${3:-0} $((${3:-0}+$2-1))); do ln "$1/$(printf f%06d.png "$i")" "seq/$(printf s%04d.png "$n")" || exit 1; n=$((n+1)); done; }
add x2 $JOIN
add j5 $((220-(JOIN-117))) $((JOIN-117))
add j6 166
[ "$n" = 503 ] || { echo "frame count $n"; exit 1; }
ffmpeg -v error -y -framerate 30 -i seq/s%04d.png -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -profile:v high -crf 12 -preset slow -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an -movflags +faststart korea-night-4k.mp4 || exit 1
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,color_space,color_primaries,color_transfer,color_range -of default=nw=1 korea-night-4k.mp4
