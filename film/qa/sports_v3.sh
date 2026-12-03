#!/bin/bash
# sports_v3.sh : assemble film/out/v3/sports.mp4 (391 frames) from the takes rendered at 960x540@30 with motion blur
# (--subframes 8, the hole 16) into film/out/takes/. One chain, no split screen; every join is a plain cut between two
# takes that end and open on their own object at the frame centre:
#   0-82    rowing: waterline IN (water_in.py), one and a half strokes, the lens closes on the near oar blade
#   83-138  skate: opens under the deck, ollie, grind, kickflip, ends on the wheel
#   139-194 badminton: opens on the cork, rally, ends on the whole shuttle
#   195-250 football: the kick, flying with the ball through the uprights
#   251-306 golf drive: club through the ball, flying with the ball
#   307-334 the hole on the same course: the ball rolls in and drops, the lens follows into the dark of the cup
#   335-390 basketball: out of that dark under the ball coming through the rim and net; the ball covers the lens (OUT)
cd "$(dirname "$0")/../out"; rm -rf v3/fr; mkdir -p v3/fr; n=0
put() { cp "$1" v3/fr/f$(printf %06d $n).png; n=$((n+1)); }
seg() { for i in $(seq $2 $(($2+$3-1))); do put takes/$1/f$(printf %06d $i).png; done; }
n=$(python3 ../qa/water_in.py takes/s3L v3/fr 83)
seg s5L 0 56
seg s6L 0 56
seg s9L 0 56
seg s7L 0 56
seg g8L 0 28
seg r7L 0 56
python3 ../qa/xblend.py v3/fr 139 195 335 # pass-through joins: both sides full-frame surface
echo frames $n
ffmpeg -y -loglevel error -framerate 30 -i v3/fr/f%06d.png -an -c:v libx264 -crf 12 -pix_fmt yuv420p -r 30 v3/sports.mp4
ffprobe -v error -select_streams v -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt -of csv=p=0 v3/sports.mp4
