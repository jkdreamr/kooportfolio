# stanford sequence working notes
- Harness gotcha: on this box a world switch AFTER `__film.freeze()` hangs the GPU process (llvmpipe, 100% CPU, >20 min) when the stanford world mounts. Do the switch in real time before freezing (render.mjs `setup(page)`; for stills use `film/scout/sstill.mjs`, plan.setup). Then wait for `__qa.gl.info.render.calls > 260`.
- Never `pkill -f` with a pattern that also appears in the same shell command line.
- Hide avatar + blue arrow: `__qa.scene.getObjectByName('village-player').visible=false` every frame.
- Sun/moon discs are screen-fixed (sky shader), so keep camera rotation small.
- Layout (world x,z): Oval S ~[20,32], Main Quad ~[20,45], Memorial Church ~[20,61], Hoover Tower ~[4.8,56], north buildings z<22. Approach campus from north (low z) looking +z.
- Good stills: west rim [-110,6,50]->[5,10,56] fov28 (train on viaduct, tower); SW falls [-70,-12,130]->[5,10,55] fov45; oval push [20,12,14]->[20,5,50] fov40; night oval/NW [48,20,68]->[18,8,24] fov34 (lit windows, halos).
- Low camera at [20,<5,>34] clips something (dark band): stay y>=6, z<=31.
- Lamp halos switch on when night>0.26 (MicroDetail).
- llvmpipe stalls forever at random frames inside the frame grab in this world; render with `FILM_GL=swiftshader`.
- First grabbed frame after the freeze is blank white: `pageSetup` in `film/shots/_stanford.mjs` spends it.
- Underside cloud puffs sit at the SW/W corners around y -10..-25; near plane is ~17, so close foreground gets cut.
- Vault room is at the origin, chest at [0,0,-3].
- v2 (fly-through): camera tables are built in `film/shots/_stanford_steady.mjs` on `film/harness/steady.mjs` (check() runs at import); render with `film/shots/render_stanford.sh <w> <h> <fps>`. Camera near plane 0.06 for close passes (the app default cuts foreground).
- Campus is about half human scale: eye level ~1.1 m, villagers' heads ~1.75 m, Oval lamp heads 2.4 m, Hoover Tower 15 m. World = (20 - 0.66*designX, 50 - (0.65*designZ + 4)).
- Flyable gaps: Quad side arcades along x=12.0 / x=27.85 (z 39..58, 0.66 m wide); alley between arts building and west wing x=8.5 (z 42..47). Entry piers at (16.4|23.6, 23.25) and the STANFORD sign at (20, 24.5) block the Oval's north entry.
- Vault room has walls on the left and back only; front and right are open to the backdrop.
- v7 line for s1+s2: plumb drop at (5.41, 54.58), one pull-out, then a straight line on heading 37 deg east of north, 12 deg down, over the west-wing roofs (ridge 4.46 m) and the red S. Measured: tower alley walls at x 7.6 and 9.3 (z 42.6..47.4); Oval lamps (1.87 m) at (12.34|27.66, 29.07|35.63) and (17.71|22.29, 26.01|38.69); entry piers (16.44|23.56, 23.25). Probes: film/scout/probe_geo.mjs, probe_map.mjs.
- s2 into a Quad arcade toward Memorial Church needs a U-turn: lint() gives yaw 122 deg/s (east arcade) and 210 deg/s (west arcade) at film speed, limit 40. Not used. film/scout/try_arcade.mjs.
- Vault: the avatar stands at (0, 0, 7.5) on the s10 line; pageSetup hides it. The crate at about (-2.3, 9.4) is removed film-only in vaultFix.
- 60 fps finals for assembly (not rendered yet): `FILM_GL=swiftshader film/shots/render_stanford.sh 3840 2160 60` -> film/out/s1_3840x2160_60 (231 frames = 223 + 8 handles), s2 (120), s10 (120), s11 (119).

## v8 (supersedes the v7 roof line): s1+s2 back on the v6 alley route
- s1 drop: 0.45 m off Hoover Tower's door face, 12.6 m down to 6.7 m in 56 frames at a constant 6.3 m/s, then one ease to 9 m/s in the pull-out.
- `alleyFix` (film/shots/_stanford_fix.mjs) is applied by s1, s2 and s12: west alley wall shifted 2.1 m west, one palm and two lamp posts moved out of the centre. The site replaces the baked mesh's geometry in its own frame update, so a one-off edit is lost; the fix wraps the renderer's render call and re-applies before every draw.
- 60 fps render command and output frame counts are unchanged from v7 above.

## Ring chain (film/RINGS.md, bars 16-21): film/out/v3/stanford.mp4, 279 frames, 960x540, 30 fps
- Build: `bash film/shots/ring_stanford.sh s12 s10 s11` (delete film/out/s12_960x540_30, s10_, s11_ first; render.mjs keeps existing frames). Frames 0-166 s1+s2 flight, 167-222 s10, 223-278 s11.
- IN: frames 0-1 flat #E0B030; a centred round hole opens in a gold cover from frame 2 and clears the corners by about frame 8, over the plumb drop at 6.3 m/s.
- OUT: s11 runs west at 7.6 m/s and dives 35 degrees into a film-only basin at (19.8, 21.7), water at y 0.42. Frames 274-276 flat cover stepping to #2A6F8F, 277-278 flat #2A6F8F.
- The football cover on s10 is off. s10 -> s11 is a hard cut from the chest's gold.

## Ring chain, pass 2 (inner joins are rings)
- Assembly (`film/shots/ring_stanford.sh`): s12 frames 0-164, s10 frames 1-59 (s10 is now 122 timeline frames: the vault half got 10 more), s11 frames 0-54 = 279.
- Oval -> tower door (delivery 150-167): a film-only dark round arch with a stone rim stands on the s12 line at the Oval; the camera flies into its centre. Flat dark (0,7,33) on 164, (0,4,32) on 165-166; s10 opens behind a centred round hole in the same dark.
- Vault -> run (212-227): a film-only gold disc swells from the chest's coin and fills the lens (222-223, about (218,187,54)); s11 opens behind a centred round hole in the same gold (224-225 flat).
- Water OUT: basin water and under-surface cover use input #406C84, measured (FILM_CAL in `_stanford_fix.mjs`) to render as (43,111,143) at the night hour; flat from 275.
- s10 vault half now starts at z 12.0 inside the doorway (was 15.2 in the passage), so the door jambs no longer cross the frame edges. Hiding the jamb meshes by position did not work and was dropped.
- The two villagers within 3.3 m of the basin are scaled to zero each draw (film-only).
- Show-around cut (ring chain cancelled; replaces every ring note above): 279 frames = s12 0-135 (drop beside Hoover Tower, alley, Oval) + s13 0-53 (straight push x=20, z 26->54, y 2.0->2.6, fov 70: red S, THE OVAL sign, Quad entry arch, fountain, Memorial Church front) + s11 0-88 (run west along z=21.7 at y=3, then one 26 m arc 60 deg left, 17.3 m/s, hour steps at 60 fps frames 70/77/84/91; ends near [-24.5, 3, 34.7] heading south-west at a pond). Two straight cuts (frames 136, 190). No film-only geometry except alleyFix in s12. Vault shot (s10), basin, portals, ring openers deleted.
- Scene-change score > 0.25 only at frame 190 (the s13->s11 cut, 0.253). Boathouse is at [-8, 42] (src/game/core/stanfordLayout.ts); whether the pond at the end of s11 is the rowing water was not confirmed.
- Pop-up cut (film/POPUP.md), replaces the split above: 279 frames = s12 0-111 (2 bars: tunnel-end disc opens over 30 fps frames 0-7, drop beside Hoover Tower, alley; pop-up wave centred [5.4, 54.5], radius 5/9/14/20/28/40/60/110 on beats) + s13 0-77 (Quad push x=20, z 26->54 at 10.8 m/s; paper title STANFORD 2.6 m at z=38, gap N|F on x=20; wave from the camera reaching z~59, church inks on the shot's 4th beat, 30 fps frame 168 of the file) + s11 0-88 (unchanged run). Cuts at frames 112 and 190; OUT is a straight cut while running.
- film/shots/_stanford_pop.mjs text-patches Home's POPUP in three places (paper shaded by scene brightness; ink decided per pixel; nothing within 0.15-0.5 m of the ground is flattened). Without the last two the island's large ground triangles stay paper and paving sinks under the lawn. popup.mjs itself is unchanged; the patch throws if its lines change.
- Transitions cut (owner: no white pop-up "it makes the world look broken"; paper letters kept; "ridiculously creative transitions"). 279 f = s12 0-111 (tunnel-end IN, tower drop, alley, Oval; paper STANFORD stands up across the flight line from the bar line, camera flies through the O) / s13 seen through the O's counter from out 76, alone 112-177 (Main Quad push, lens 8 deg up) / s11 seen in a disc growing out of Memorial Church's round emblem 178-189, alone from 190 (run, 15.2 m/s) / night (s11n, same pass at 21.5 h) sweeps in behind a slanted edge 222-249. Film-only key-green sheets in s12 (O counter) and s13 (emblem disc); film/shots/comp_stanford.py composites, the emblem disc matted from geometry because the engine's outline pass draws edges over the key colour. popup.mjs is no longer used by stanford. The emblem is farther than (20, 4.7, 57.9) assumed for the disc; the disc lines up on screen only.
- Tunnel/speed pass: `tunnelIn` (_stanford_fix.mjs) is now a film-only tunnel (tube r 1.6 m, ribs, sleepers, rails) along the lens axis, mouth 12 m ahead reaching the lens at 30 fps frame 8 (45 m/s, not 15); the lens points down the tower so the mouth shows campus ground, not sky. `tables.quad` runs 5.7 m/s then ramps (table frames 164-204) to 15.2 m/s, held through the emblem join. Scene score max 0.231 (frame 7, burst out).
