#!/bin/sh
# 4K master of the ksig section (223 frames, 3840x2160, 30 fps) from film/shots/ksig.mjs, as rendered on the CPU box.
# Run from the repo root with the dev server the harness expects already up (film/harness/render.mjs --url default).
#   sh film/shots/lib/ksig-4k.sh render   # all chunks, in order; finished frames are skipped, so it resumes
#   sh film/shots/lib/ksig-4k.sh encode   # film/out/v3/ksig_4k.mp4
# Chunks are the ones the approved 960x540 cut was rendered in (same sub-frames, shutter 0.5). On the CPU box the first
# chunk ran alone in one process and the others ran one after another in a second process at the same time.
# FILM_GL defaults to swiftshader (llvmpipe hangs on frames with a dancer close to the lens); FILM_GL=gpu on film/gpu.
W=${KSIG_W:-3840}; H=${KSIG_H:-2160}; OUT=film/out/ksig_$H
export FILM_GL=${FILM_GL:-swiftshader}
chunk() { node film/harness/render.mjs film/shots/ksig.mjs --w $W --h $H --fps 30 --from $1 --to $2 --subframes $3 --shutter 0.5 --out $OUT || exit 1; }
case "$1" in
render)
  chunk 0 183 8
  chunk 183 190 16
  chunk 190 194 32
  chunk 194 198 32
  chunk 198 201 32
  chunk 201 206 16
  chunk 206 212 16
  chunk 212 217 16
  chunk 217 223 16 ;;
encode)
  for n in $(seq 0 222); do [ -s "$(printf "$OUT/f%06d.png" $n)" ] || { echo "missing frame $n"; exit 1; }; done
  mkdir -p film/out/v3
  ffmpeg -y -loglevel error -framerate 30 -i $OUT/f%06d.png -frames:v 223 -vf "format=yuv420p" -c:v libx264 -profile:v high -crf 12 -preset slow -pix_fmt yuv420p -r 30 -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv film/out/v3/ksig_4k.mp4
  ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,nb_frames,profile -of csv=p=0 film/out/v3/ksig_4k.mp4 ;;
*) echo "usage: $0 render|encode"; exit 1 ;;
esac
