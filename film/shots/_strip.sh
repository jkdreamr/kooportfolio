#!/bin/bash
# Review strip: 8 evenly spaced frames of one preview directory in a 4x2 tile. Usage: film/shots/_strip.sh <dir> <out.png>
n=$(ls $1/f*.png | wc -l); args=""; for i in 0 1 2 3 4 5 6 7; do args="$args -i $1/$(printf f%06d.png $(( i*(n-1)/7 )))"; done
ffmpeg -y -loglevel error $args -filter_complex "hstack=inputs=8,scale=7680:-1,untile=8x1,scale=480:-1,tile=4x2" $2 2>/dev/null || ffmpeg -y -loglevel error $args -filter_complex "[0][1][2][3]hstack=4[a];[4][5][6][7]hstack=4[b];[a][b]vstack,scale=1920:-1" $2
