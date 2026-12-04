#!/bin/bash
# Master of the locked stanford section (279 frames, 30 fps) at W x H, from passes rendered at that size (nothing upscaled).
# Usage: master_stanford.sh W H OUTDIR [PASSDIR]
#   PASSDIR holds s12/ s13/ s11n/ s11u/ with f%06d.png (as master_render_stanford.sh writes them). Without PASSDIR the
#   passes are read from film/out/<pass>_WxH_30_mb, where render_stanford.sh W H 30 puts them.
# Writes OUTDIR/frames/%04d.png and OUTDIR/stanford_WxH.mp4 (H.264 High, crf 12, slow, yuv420p, BT.709, no audio).
W=$1 H=$2 O=$(realpath "$3"); [ -n "$4" ] && export FILM_PASSES="$(realpath "$4")/%s/f%06d.png"; cd "$(dirname "$0")/../.."
mkdir -p $O/frames
FILM_W=$W FILM_H=$H python3 film/shots/comp_stanford.py $O/frames || exit 1
[ $(ls $O/frames | wc -l) = 279 ] || { echo "frame count != 279"; exit 1; }
ffmpeg -v error -y -framerate 30 -i $O/frames/%04d.png -vf "scale=out_color_matrix=bt709:out_range=tv" -c:v libx264 -profile:v high -preset slow -crf 12 \
  -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart -an $O/stanford_${W}x$H.mp4
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,r_frame_rate,nb_read_frames,profile,pix_fmt,color_space,color_transfer,color_primaries -of csv=p=0 $O/stanford_${W}x$H.mp4
