#!/bin/bash
# sports_v3.sh : assemble film/out/v3/sports.mp4 (447 frames) from the takes rendered at 960x540@30 with motion blur
# (--subframes 8, the hole 16) into film/out/takes/. One chain, no split screen; each join is a pass-through: the object grows ~1.5x a frame to the
# lens, 2+2 frames of its moving surface (cover.py), the next object shrinks away the same way:
#   0-82    rowing: waterline IN (water_in.py), one and a half strokes, the lens closes on the near oar blade
#   83-138  skate: opens under the deck, ollie, grind, kickflip, ends on the wheel
#   139-194 badminton: opens on the cork, rally, ends on the whole shuttle
#   195-250 football: the kick, flying with the ball through the uprights; the ball hangs high in the evening sky
#   251-306 gym (the extra bar): the barbell's plate hangs where the football was; one bench press (bar on the chest 272, lockout 293), the lens travelling up the bar's line to the plate
#   307-362 golf drive: the white ball in the night sky where the bar's steel end was, flying with it down to the fairway
#   363-390 the hole on the same course: the ball rolls in and drops, the lens follows into the dark of the cup
#   391-446 basketball: out of that dark under the ball coming through the rim and net; the ball covers the lens (OUT)
cd "$(dirname "$0")/../out"; rm -rf v3/fr; mkdir -p v3/fr; n=0
put() { cp "$1" v3/fr/f$(printf %06d $n).png; n=$((n+1)); }
seg() { for i in $(seq $2 $(($2+$3-1))); do put takes/$1/f$(printf %06d $i).png; done; }
n=$(python3 ../qa/water_in.py takes/s3M v3/fr 83)
seg s5M 0 56
seg s6M 0 56
seg s9M 0 56
seg w8M 0 56
seg s7M 12 56
seg g8L 0 28
seg r7M 2 56   # in from the take's third frame: the ball under the rim is in picture on the first frame after the cup
python3 ../qa/cover.py v3/fr 83 139 195 251 307 363 391 # spray, and the pass-throughs made of the two renders themselves
echo frames $n
ffmpeg -y -loglevel error -framerate 30 -i v3/fr/f%06d.png -an -c:v libx264 -crf 12 -pix_fmt yuv420p -r 30 v3/sports.mp4
ffprobe -v error -select_streams v -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt -of csv=p=0 v3/sports.mp4
