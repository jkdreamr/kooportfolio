#!/bin/sh
# Assemble film/out/v3/ksig.mp4 (223 frames, 960x540, 30 fps) from the frames of film/shots/ksig.mjs:
#   FILM_GL=swiftshader node film/harness/render.mjs film/shots/ksig.mjs --w 960 --h 540 --fps 30 [--from a --to b]
# (the default rasteriser, llvmpipe, hangs for tens of minutes on frames with a dancer close to the lens).
# Every frame is the render as it came out, in order; the only grade is the black point: the scene's night tint
# lifts black to (0,6,33) and it is pulled back to black.
cd "$(dirname "$0")/../../out" || exit 1
mkdir -p v3
for n in $(seq 0 222); do [ -s "$(printf "ksig_960x540_30/f%06d.png" $n)" ] || { echo "missing frame $n"; exit 1; }; done
ffmpeg -y -loglevel error -framerate 30 -i ksig_960x540_30/f%06d.png -frames:v 223 -vf "colorlevels=gimin=6/255:bimin=33/255,format=yuv420p" -c:v libx264 -crf 12 -preset medium -pix_fmt yuv420p -r 30 -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv v3/ksig.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,nb_frames -of csv=p=0 v3/ksig.mp4
