Placeholder plates the paper session renders behind the real rip until home and reveal send theirs.
- opp.mjs runs in a checkout of film/s-home (ab5697d or later), copied to film/shots/: `NOSH=1 PINK=0.12 node film/harness/render.mjs film/shots/opp.mjs --w 960 --h 540 --fps 30 --to 223`. NOSH=1 switches cast shadows off: with them on the software renderer stalls for minutes per frame once the islands stand.
- e1x.mjs runs in a checkout of film/s-reveal (eb3bc31 or later), once per FILM_WORLD=home|stanford|korea; the three passes are laid together with a per-pixel minimum.
- ops.mjs + _site_table.json run in a checkout of film/s-home, copied to film/shots/: `NOSH=1 node film/harness/render.mjs film/shots/ops.mjs --w 960 --h 540 --fps 30 --to 223`. The camera table is the site's own flight camera logged from the real peephole (film/shots/rip.mjs meta.cams), exact for frames 0-46, then the same path travelled slower. The software renderer stalls for up to half an hour mid-run and then carries on.
- e1x.mjs with EASE=0.7 keeps a steady pull-back (plate behind paper_close). `film/comp/paper.sh open|close PLATEDIR` lays the site-speed rip over any plate.
- `cls.mjs` (runs in film/s-home beside ops.mjs): plate behind paper_close, 249 frames at 30 fps. Site flight table reversed,
  locked hour (HOUR, default 18.9), islands flat (0.14 height) but coloured. `NOSH=1 node film/harness/render.mjs film/shots/cls.mjs --w 960 --h 540 --fps 30 --from 0 --to 249`,
  then `film/comp/paper.sh close PLATEDIR`. The open plate is ops.mjs with `H0=5.6 H1=5.6` (locked hour).
