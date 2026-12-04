#!/bin/bash
cd ~/film-prod/wt/s-home
export LSIZE=32 NOSH=1 FILM_GL=swiftshader WCLOCK=26.88
exec ~/film-prod/4k/wd4k.sh ~/film-prod/4k/plate/f 112 900 -- node film/harness/render.mjs film/shots/cls.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --shutter 0.5
