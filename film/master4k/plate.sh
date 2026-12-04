#!/bin/bash
cd ~/film-prod/wt/s-home
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
export LSIZE=32 NOSH=1 FILM_GL=swiftshader WCLOCK0=21.40 WCLOCK=26.60
exec ~/film-prod/4k/wd4k.sh ~/film-prod/4k/plate3/f 112 900 -- node film/harness/render.mjs film/shots/cls.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --shutter 0.5
