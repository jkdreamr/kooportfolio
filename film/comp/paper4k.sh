#!/bin/bash
# paper4k.sh PLATEDIR OUTDIR [OUT.mp4]  -- the 3840x2160 master of paper_close, the same steps as `paper.sh close` with every
# source re-rendered large (nothing is scaled up): PLATEDIR = cls.mjs at 3840x2160 (LSIZE=32: the 8 px glows of the 960 cut),
# $RIP4/k0c,k1c = the 1/32-speed key takes at 3840x2160, $RIP4/cardA,B,D = the page rasters at 5760x3240 (the card's push-in
# reaches 1.34x), sprites = the same 1920x1080 key renders (every one is still scaled down). The rip's timing map is taken
# from the low-res takes in $RIP so the blurred keys use the same source frames as the approved cut.
set -e
here=$(cd "$(dirname "$0")" && pwd); RIP=${RIP:-$HOME/film-prod/rip}; RIP4=${RIP4:-$HOME/film-prod/4k}; plate=$1; od=$2
out=${3:-$od/../paper_close_4k.mp4}; J=${J:-8}; mkdir -p "$od"
[ -d "$RIP4/k0mc" ] || (cd "$RIP" && SRC="$RIP4" NOUT=46 python3 "$here/ripblur.py")
python3 "$here/rip.py" "$RIP4/k0mc" "$RIP4/k1mc" "$plate" "$od" 111 --reverse --start -1
for ((j = 0; j < J; j++)); do
  OUTW=3840 F0=$((111 + 168 * j / J)) F1=$((111 + 168 * (j + 1) / J)) BALLDIR=${BALLDIR:-$HOME/film-prod/spr4/f} SUB=16 python3 "$here/card2.py" "$od" \
    "$RIP4/cardA/f000000.png" "$RIP4/cardB/f000000.png" "$RIP4/cardD/f000000.png" "$RIP4/cardB/meta.json" "${SPR:-$HOME/film-prod/sprF}" &
done; wait
ffmpeg -v error -y -framerate 30 -i "$od/f%06d.png" -vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p" \
  -c:v libx264 -profile:v high -preset slow -crf 12 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an "$out"
ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames,width,height,profile,pix_fmt,color_space,r_frame_rate -of csv=p=0 "$out"
