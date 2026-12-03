#!/bin/bash
# sports_v3.sh : assemble film/out/v3/sports.mp4 (391 frames) from the join takes rendered at 960x540@30 into
# film/out/takes/<shot>J. The joins are plain concatenations; each take is shot so its own first and last frames carry
# the link: rowing sinks under its own waterline (lens under water 3 frames) | skate deck underside lifting off the
# lens, wheel growing | cork growing, shuttle | football (same spot and size), football | golf ball (same spot, size
# and light), drive | the real hole on the same course, dark of the real cup | dark underside of the real basketball
# coming through the real rim (lens travelling down on both sides). The last frames are the basketball covering the
# lens. Panels land on film beats 86-88, out on beat 90 (local 84); cuts at local frames 111, 139, 195, 251, 307, 335
# (13.95 frames per beat, sequence starts at film frame 1172).
cd "$(dirname "$0")/../out"; rm -rf v3/fr; mkdir -p v3/fr; n=0
put() { cp "$1" v3/fr/f$(printf %06d $n).png; n=$((n+1)); }
flat() { ffmpeg -y -loglevel error -f lavfi -i "color=c=$1:s=960x540" -frames:v 1 v3/_flat.png; for i in $(seq 1 $2); do put v3/_flat.png; done; }
seg() { for i in $(seq $2 $(($2+$3-1))); do put takes/$1/f$(printf %06d $i).png; done; }
n=$(python3 ../qa/split_open.py takes v3/fr 0 )   # 0-110: rowing, one take: waterline IN, panels hard-cut in on beats (28, 42, full 3 x 2 grid on 56), out on 84; ends sinking back under the waterline
seg s5J 28 28    # skate: the last 2 beats (kickflip, landing), opens under the deck as it leaves the lens; ends on the wheel growing
seg s6J 0 56     # badminton
seg s9D 0 56     # football, whole kick: opens and ends on the ball (s9D = s9 rendered at 1920x1080 and area-scaled to 960x540: the ball leather moires at 1x)
seg s7J 0 56     # golf drive: the club comes through the ball close to the lens on frames 7-9
seg g8J 0 28     # the real hole on the real green; the putt drops and the lens follows it down into the dark of the cup
seg r7J 0 56     # basketball: out of that dark under the made three, lens still going down, straight up through the real rim and net; the ball falls through toward the lens and covers it (OUT)
python3 ../qa/split_open.py sheet v3/fr 111   # the water rowing sank under still covers the lens at 111 and falls away over 112-114
echo frames $n
ffmpeg -y -loglevel error -framerate 30 -i v3/fr/f%06d.png -an -c:v libx264 -crf 12 -pix_fmt yuv420p -r 30 v3/sports.mp4
ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt -of csv=p=0 v3/sports.mp4
for f in 0 1 389 390; do echo -n "$f $(ffmpeg -loglevel error -i v3/sports.mp4 -vf "select=eq(n\,$f),scale=1:1:flags=area" -frames:v 1 -f rawvideo -pix_fmt rgb24 - | xxd -p) "; done; echo
