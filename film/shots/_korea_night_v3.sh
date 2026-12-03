#!/bin/bash
# Assemble film/out/v3/korea-night.mp4: 447 frames, 960x540, 30 fps, three shots.
# Expects each shot's frames under film/out/ (render.mjs --w 960 --h 540 --fps 30 --subframes 8; j5 with 16).
#   x2 121 (0-120)   korea-day's east pose straight down the night street, past the photo booth (the inserted bar,
#                    56-111: flashes 63 66 70 73, strip 76-85), under the lintel of the film-only Line 5 entrance
#   j5 216 (121-336) from its 5th frame: street stair out of the same dark, concourse, platform, train, in through the
#                    doors, far doors close (309-314), tunnel lights
#   j6 110 (337-446) the same doors (closed 337) opening on the Han under the bridge, the flight to the moon
# No grading, no flat-colour plates, no held or blended frames. Then prints ffmpeg's scene-change score for every
# frame above 0.25.
cd "$(dirname "$0")/../out" || exit 1
rm -rf v3/seq; mkdir -p v3/seq
n=0
add() { for i in $(seq ${3:-0} $((${3:-0}+$2-1))); do cp "$1/$(printf f%06d.png "$i")" "v3/seq/$(printf s%04d.png "$n")" || exit 1; n=$((n+1)); done; }
add v14/x2 121
add v10/j5 36 4   # comes in out of the stairwell dark, stepping to the station balance
add v8/j5 180 40
add v8/j6 110
[ "$n" = 447 ] || { echo "frame count $n"; exit 1; }
ffmpeg -v error -y -framerate 30 -i v3/seq/s%04d.png -c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -an v3/korea-night.mp4 || exit 1
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_frames -of csv=p=0 v3/korea-night.mp4
ffmpeg -v error -i v3/korea-night.mp4 -vf "select='gt(scene,0.25)',metadata=print:file=-" -an -f null - | paste - - | sed -E 's/.*pts:([0-9]+).*scene_score=([0-9.]+)/scene \1 \2/'
