# Home sequence working notes (treatment v2)

Brief v2 (director): previews only, 960x540/30, no 4K until told. Send h1-h4 first, even rough, then h5, h6, x3.
- h1 (224f): first frames near-white haze (cloud hand-over), three islands at three haze depths, already diving at Home. [Zelda 0:12-0:23]
- h2+h3+h4 (223+223+223f) = ONE take, delivered split at the cut frames. Whole island, down past a waterfall and the water
  wheel, over the rim to roof height, a tree canopy fills the lens (hidden join allowed), head height down the village street
  right behind a walking villager, lamps and doors close, the theater's real door fills the frame (second hidden join),
  interior scene, down the aisle to the screen. [Evil Genius 2 0:00.8-0:47, Right Up Our Alley]
- h5 (224f): begin on the rail dead level and edge on, a thin horizontal line across the centre of frame, then lift to ride
  just above the carriage roofs; a trestle pier/pole passes the lens every beat (27.9 frames).
- h6 (223f): toward bright haze; the last carriage body wipes the lens on the final beat; >=10 near-uniform bright frames.
- x3 (56f): street-level run on Home at dawn, travelling screen left to right at constant heading and speed toward open air.
- Camera rules: fly low (1-4 m), fast, close, bank into turns, full speed on frame 0, leave every shot moving. No push-ins/orbits.

Facts found by scouting
- Map: film/scout/map.mjs renders a top-down (13.5 px/unit at 1920x1080, centre [-6,-18], screen up = -z).
  film/scout/hm.mjs ray-casts a 1-unit height grid into film/out/hm.json (x0=-58, z0=-58, out[z][x]); site meshes have
  raycast disabled, so it calls Mesh.prototype.raycast from a fresh three import.
- Main street runs east-west at z -20..-15, clear from x -40 to +17. North row of buildings z -29..-21:
  theater (MovieTheaterBuilding-baked at [-24,0,-25], x -30..-19, door on the south face), red roof x -17..-5, green -4..4,
  dark green 6..17. South row z -15..-8. Second street z about -7. Cross lane x about -33 and x 18.5.
  Town Hall keep [-4,-39]; observatory mound [-20,-39]; station platform x -45..-37 z -20; hangar x 22..31 z -28..-17.
  Ponds/falls: north [-11,-51], NE [14,-42], SE [11,11]; water wheel on the SE rim near [21,12]. Big tree canopy [20,2].
- Avatar spawns at [-2.5, 5]; the cat follows the avatar (hidden in shots) -- teleport the avatar to place the cat.
- Journey train cars (engine first) at progress p: 0.012 [-49.3,-21.2], 0.05 [-46.4,-31.1], 0.09 [-44.3,-41.7],
  0.13 [-38.2,-50.6], 0.17 [-28.3,-54.6], 0.21 [-17.5,-54.6], 0.25 [-6.8,-52.5], 0.29 [3.7,-50.1]; rail y = 1.
  Veil is fully white from about p 0.43; world swap at 0.50 (helper clamps seek to 0.485).
- The welcome panel blocks travel requests: setState({ panel: "none" }) first.
- llvmpipe stalls: single frames sometimes take 5-15 min with one rasteriser thread at 100% (seen in h4, h5, h6 previews
  at different frames). Never run more than two renders at once; a stalled render usually has to be killed and rerun.
- pkill -f / pgrep -f on "render.mjs"/"still.mjs" kills the calling shell too; kill by pid.

State at treatment v2 rough pass (update when it changes)
- Modules: h1 (dive), _take.mjs + h2/h3 (one take), h4 (theater interior scene), _rail.mjs + h5/h6 (train), x3 (run).
  _flight.mjs = waypoint flight with look-ahead and banking; roll in the harness is RADIANS (flightFrames converts).
- Height grid: the theater front (marquee, top 4.3) starts at z about -19.5..-20, not -21. Red doors fill the lens from take
  frame ~435.
- h3 preview hang: a straight-through render stops producing frames (seen at output frame 28 once, at 107 several times;
  one Chrome process at >100% CPU, memory fine). NOT the view: stills of frames 100-111 take 0.6-3.5 s, and
  `render.mjs ... --from 104` renders 104-111 normally. Cause unknown. Workaround used for the rough: frames 107-111
  came from a separate `--from 104` run (world state differs at that join). `[pageerror] ... 'isReady'` shows in some
  h3 logs; not shown to be related.
- pv.sh: watchdog limit must exceed the re-step time of a resumed render (it once killed healthy resumes); each try now
  logs to <id>.try<N>.log. homeShot has preroll 0, so `--from N` starts at frame N without re-stepping.
- film/scout/h3dbg.mjs: per-frame trace through pageerror (the only page channel render.mjs prints).
- Unverified: that flying through the tree canopy is what stalled h3 at frame 4 (never timed). Path currently passes beside it.
- Pending director change: h1 opens on o2's dawn sky (hour/heading/colour to come in the shared phase notes), no white
  cloud, already diving, islands rising into frame within the first half bar.
- Kill renders by explicit pid (ps | awk, excluding awk); patterns that match the calling shell kill it.
