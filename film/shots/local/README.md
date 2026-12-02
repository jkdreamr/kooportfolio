Placeholder plates the paper session renders behind the real rip until home and reveal send theirs.
- opp.mjs runs in a checkout of film/s-home (ab5697d or later), copied to film/shots/: `NOSH=1 PINK=0.12 node film/harness/render.mjs film/shots/opp.mjs --w 960 --h 540 --fps 30 --to 223`. NOSH=1 switches cast shadows off: with them on the software renderer stalls for minutes per frame once the islands stand.
- e1x.mjs runs in a checkout of film/s-reveal (eb3bc31 or later), once per FILM_WORLD=home|stanford|korea; the three passes are laid together with a per-pixel minimum.
