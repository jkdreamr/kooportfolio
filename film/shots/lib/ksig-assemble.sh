#!/bin/sh
# Assemble film/out/v3/ksig.mp4 (223 frames, 960x540, 30 fps) from the frames of film/shots/ksig.mjs rendered at 30 fps:
#   node film/harness/render.mjs film/shots/ksig.mjs --w 960 --h 540 --fps 30 [--from a --to b]
# The default rasteriser (llvmpipe) hangs for tens of minutes on some frames with a dancer close to the lens;
# FILM_GL=swiftshader renders those (output differs by under 1 code value on average).
# Grade: the scene's night tint lifts black to (0,6,33), pulled back to black; the whip (frames 42-45) gets a
# vertical blur; the first and last two frames are flat black.
cd "$(dirname "$0")/../../out" || exit 1
mkdir -p v3
for n in $(seq 0 222); do [ -s "$(printf "ksig_960x540_30/f%06d.png" $n)" ] || { echo "missing frame $n"; exit 1; }; done
ffmpeg -y -loglevel error -framerate 30 -i ksig_960x540_30/f%06d.png -frames:v 223 -vf "colorlevels=gimin=6/255:bimin=33/255,gblur=sigma=0.3:sigmaV=14:enable='eq(n,42)+eq(n,45)',gblur=sigma=0.3:sigmaV=38:enable='eq(n,43)+eq(n,44)',drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='lt(n,2)+gte(n,221)',format=yuv420p" -c:v libx264 -crf 12 -preset medium -pix_fmt yuv420p -r 30 -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv v3/ksig.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,nb_frames -of csv=p=0 v3/ksig.mp4
