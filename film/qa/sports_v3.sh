#!/bin/bash
# sports_v3.sh : assemble film/out/v3/sports.mp4 (391 frames, film/RINGS.md) from the round-object join takes rendered
# at 960x540@30 into film/out/takes/<shot>J. Every take opens and ends on its round object centred at 70% of the frame
# height, so the joins are plain concatenations: blade | wheel | wheel | shuttle | cork | football | football | golf
# ball | golf ball | basketball. The last 2 frames are the dark of the real golf cup. Panels land on film beats 84-89, the push starts on beat 90 (local 84); cuts at local frames 111, 139, 195, 251, 307, 363 = film beats 92, 94, 98, 102, 106, 110
# (13.95 frames per beat, sequence starts at film frame 1172).
cd "$(dirname "$0")/../out"; rm -rf v3/fr; mkdir -p v3/fr; n=0
put() { cp "$1" v3/fr/f$(printf %06d $n).png; n=$((n+1)); }
flat() { ffmpeg -y -loglevel error -f lavfi -i "color=c=$1:s=960x540" -frames:v 1 v3/_flat.png; for i in $(seq 1 $2); do put v3/_flat.png; done; }
seg() { for i in $(seq $2 $(($2+$3-1))); do put takes/$1/f$(printf %06d $i).png; done; }
n=$(python3 ../qa/split_open.py takes v3/fr 0)   # 0-92: split-screen opener, six live panels one per beat, rowing pushes the rest off (transition #5)
seg s3J 96 18    # rowing full frame, same take as its panel, uncut; ends with the blade arriving at the lens
seg s5J 28 28    # skate: the last 2 beats (kickflip, landing), chased from behind; ends on the wheel
seg s6J 0 56     # badminton
seg s9J 0 56     # football, whole kick: opens and ends on the ball
seg s7J 0 56     # golf drive
seg r45J 0 56    # basketball: down the blacktop, ball through the real rim and net, lens straight down
seg g8J 0 28     # match cut to the real hole on the real green; the lens follows the ball down into the cup, last 2 frames dark (OUT half of transition #7)
echo frames $n
ffmpeg -y -loglevel error -framerate 30 -i v3/fr/f%06d.png -an -c:v libx264 -crf 12 -pix_fmt yuv420p -r 30 v3/sports.mp4
ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt -of csv=p=0 v3/sports.mp4
for f in 0 1 389 390; do echo -n "$f $(ffmpeg -loglevel error -i v3/sports.mp4 -vf "select=eq(n\,$f),scale=1:1:flags=area" -frames:v 1 -f rawvideo -pix_fmt rgb24 - | xxd -p) "; done; echo
