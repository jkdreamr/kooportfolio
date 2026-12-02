#!/bin/bash
# sports_v3.sh : assemble film/out/v3/sports.mp4 (391 frames) from the join takes rendered at 960x540@30 into
# film/out/takes/<shot>J. The joins are plain concatenations; each take is shot so its own first and last frames carry
# the link: oar blade across the lens | deck underside leaving the lens, wheel growing | cork growing, shuttle |
# football (same spot and size), football | golf ball (same spot, size and light), golf ball | basketball, rim | cup.
# The last 2 frames are the dark of the real golf cup. Panels land on film beats 84-89, the push starts on beat 90
# (local 84); cuts at local frames 111, 139, 195, 251, 307, 363 = film beats 92, 94, 98, 102, 106, 110
# (13.95 frames per beat, sequence starts at film frame 1172).
cd "$(dirname "$0")/../out"; rm -rf v3/fr; mkdir -p v3/fr; n=0
put() { cp "$1" v3/fr/f$(printf %06d $n).png; n=$((n+1)); }
flat() { ffmpeg -y -loglevel error -f lavfi -i "color=c=$1:s=960x540" -frames:v 1 v3/_flat.png; for i in $(seq 1 $2); do put v3/_flat.png; done; }
seg() { for i in $(seq $2 $(($2+$3-1))); do put takes/$1/f$(printf %06d $i).png; done; }
n=$(python3 ../qa/split_open.py takes v3/fr 0)   # 0-92: split-screen opener, six live panels one per beat, rowing pushes the rest off (transition #5)
seg s3J 96 18    # rowing full frame, same take as its panel, uncut; ends on the oar blade swinging across the lens, left to right
seg s5J 28 28    # skate: the last 2 beats (kickflip, landing), opens under the deck as it leaves the lens; ends on the wheel growing
seg s6J 0 56     # badminton
seg s9J 0 56     # football, whole kick: opens and ends on the ball
seg s7J 0 56     # golf drive: the club comes through the ball close to the lens on frames 7-9
seg r45J 0 56    # basketball: down the blacktop, ball through the real rim and net, lens straight down
seg g8J 0 28     # match cut to the real hole on the real green; the lens follows the ball down into the cup, last 2 frames dark (OUT half of transition #7)
echo frames $n
ffmpeg -y -loglevel error -framerate 30 -i v3/fr/f%06d.png -an -c:v libx264 -crf 12 -pix_fmt yuv420p -r 30 v3/sports.mp4
ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt -of csv=p=0 v3/sports.mp4
for f in 0 1 389 390; do echo -n "$f $(ffmpeg -loglevel error -i v3/sports.mp4 -vf "select=eq(n\,$f),scale=1:1:flags=area" -frames:v 1 -f rawvideo -pix_fmt rgb24 - | xxd -p) "; done; echo
