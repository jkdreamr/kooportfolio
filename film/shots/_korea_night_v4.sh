#!/bin/bash
# Assemble film/out/v4/korea-night.mp4: 503 frames, 960x540, 30 fps, three renders, two takes.
# Expects each shot's frames under film/out/v15 (render.mjs --w 960 --h 540 --fps 30 --subframes 8).
#   x2 JOIN (0..JOIN-1)   korea-day's east pose down the night street, past the photo booth (flashes 63 66 70 73,
#                         strip 76-96), into the film-only lit stairwell (_stairwell.mjs)
#   j5 (JOIN..336)        from its (JOIN-117)th frame: the same stairwell on the same camera line, concourse,
#                         platform, train, in through the doors, far doors close (309-314), tunnel lights
#   j6 166 (337-502)      the doors opening on the Han: the river bar (337-392), bridge, climb, tower, moon (502)
# The x2/j5 join is not a cut in the picture: both draw the same stairwell from the same camera table.
# No grading, no flat-colour plates, no held or blended frames.
JOIN=${JOIN:-127}
cd "$(dirname "$0")/../out" || exit 1
rm -rf v4/seq; mkdir -p v4/seq
n=0
add() { for i in $(seq ${3:-0} $((${3:-0}+$2-1))); do cp "$1/$(printf f%06d.png "$i")" "v4/seq/$(printf s%04d.png "$n")" || exit 1; n=$((n+1)); done; }
add v16/x2 $JOIN
add v15/j5b $((149-JOIN)) $((JOIN-117))   # stair frames, with the station's own rail sleeved
add v15/j5 188 32
add v15/j6 166
[ "$n" = 503 ] || { echo "frame count $n"; exit 1; }
ffmpeg -v error -y -framerate 30 -i v4/seq/s%04d.png -c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -an v4/korea-night.mp4 || exit 1
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_frames -of csv=p=0 v4/korea-night.mp4
ffmpeg -v error -i v4/korea-night.mp4 -vf "select='gt(scene,0.25)',metadata=print:file=-" -an -f null - | paste - - | sed -E 's/.*pts:([0-9]+).*scene_score=([0-9.]+)/scene \1 \2/'
