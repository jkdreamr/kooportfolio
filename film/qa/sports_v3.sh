#!/bin/bash
# sports_v3.sh : assemble film/out/v3/sports.mp4 (391 frames, film/RINGS.md) from the round-object join takes rendered
# at 960x540@30 into film/out/takes/<shot>J. Every take opens and ends on its round object centred at 70% of the frame
# height, so the joins are plain concatenations: blade | wheel | wheel | shuttle | cork | football | football | golf
# ball | golf ball | basketball. Joins start at local frames 84, 139, 195, 251, 307 = film beats 90, 94, 98, 102, 106
# (13.95 frames per beat, sequence starts at film frame 1172).
cd "$(dirname "$0")/../out"; rm -rf v3/fr; mkdir -p v3/fr; n=0
put() { cp "$1" v3/fr/f$(printf %06d $n).png; n=$((n+1)); }
flat() { ffmpeg -y -loglevel error -f lavfi -i "color=c=$1:s=960x540" -frames:v 1 v3/_flat.png; for i in $(seq 1 $2); do put v3/_flat.png; done; }
seg() { for i in $(seq $2 $(($2+$3-1))); do put takes/$1/f$(printf %06d $i).png; done; }
flat 0x2A6F8F 2
# rowing: the lens breaks the surface: the water line drops down the frame over 6 frames
for i in 0 1 2 3 4 5; do L=$(( -30 + (i+1)*(i+1)*17 )); ffmpeg -y -loglevel error -i takes/s3J/f$(printf %06d $((i+10))).png -vf "format=rgb24,geq=r='if(gt(Y,$L+14*sin(X/55+$i)),42+(r(X,Y)-42)*0.15,r(X,Y))':g='if(gt(Y,$L+14*sin(X/55+$i)),111+(g(X,Y)-111)*0.15,g(X,Y))':b='if(gt(Y,$L+14*sin(X/55+$i)),143+(b(X,Y)-143)*0.15,b(X,Y))'" v3/_w.png; put v3/_w.png; done
seg s3J 16 76    # rowing: ends on the frame where the blade fills the lens (film beat 90)
seg s5J 1 55     # skate (join on beat 94)
seg s6J 0 56     # badminton
seg s9J 0 56     # football (beats 98-102)
seg s7J 0 56     # golf
seg r45J 0 82    # basketball -> rim -> net -> cup
flat 0x000000 2
echo frames $n
ffmpeg -y -loglevel error -framerate 30 -i v3/fr/f%06d.png -an -c:v libx264 -crf 12 -pix_fmt yuv420p -r 30 v3/sports.mp4
ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt -of csv=p=0 v3/sports.mp4
for f in 0 1 389 390; do echo -n "$f $(ffmpeg -loglevel error -i v3/sports.mp4 -vf "select=eq(n\,$f),scale=1:1:flags=area" -frames:v 1 -f rawvideo -pix_fmt rgb24 - | xxd -p) "; done; echo
