#!/bin/sh
# Assemble film/out/v3/ksig.mp4 (223 frames, 960x540, 30 fps) from the frames of film/shots/ksig.mjs rendered at 30 fps.
# Frames 98-109 and 159-163 hang the software rasteriser and are not rendered: the run steps over them (skipped
# time on the same straight line), and the cup rise (frames 2-41) is stretched 1.425x with blended in-betweens to
# keep the length. Grade: the scene's night tint lifts black to (0,6,33), pulled back to black; the whip gets a
# vertical blur; the first and last two frames are flat black.
cd "$(dirname "$0")/../../out" || exit 1
rm -rf seqi cupi; mkdir seqi cupi v3 2>/dev/null
ffmpeg -y -loglevel error -framerate 30 -start_number 2 -i ksig_960x540_30/f%06d.png -frames:v 40 -vf "setpts=1.425*PTS,minterpolate=fps=30:mi_mode=blend" -frames:v 57 cupi/%03d.png
n=0; add() { cp "$1" seqi/$(printf %06d $n).png; n=$((n+1)); }
add ksig_960x540_30/f000000.png; add ksig_960x540_30/f000001.png
for f in cupi/*.png; do add $f; done
for k in $(seq 42 97) $(seq 110 158) $(seq 164 222); do add ksig_960x540_30/$(printf f%06d.png $k); done
[ $n = 223 ] || { echo "frame count $n"; exit 1; }
W0=59 # first whip frame
ffmpeg -y -loglevel error -framerate 30 -i seqi/%06d.png -vf "colorlevels=gimin=6/255:bimin=33/255,gblur=sigma=0.3:sigmaV=14:enable='eq(n,$W0)+eq(n,$((W0+3)))',gblur=sigma=0.3:sigmaV=38:enable='eq(n,$((W0+1)))+eq(n,$((W0+2)))',drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='lt(n,2)+gte(n,221)',format=yuv420p" -c:v libx264 -crf 12 -preset medium -pix_fmt yuv420p -r 30 -an -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv v3/ksig.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,nb_frames -of csv=p=0 v3/ksig.mp4
