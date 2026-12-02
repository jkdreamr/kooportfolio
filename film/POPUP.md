# Pop-up book cut (v4). Owner go-ahead: "all sorts of graphics, transitions, whatever you want".

Idea: the site opens by tearing paper, so the whole world is paper. Behind the real page rip the three islands lie flat and white like blank paper relief. On the first hit they stand up and colour floods into them. Wherever the camera flies, the world pops up out of the ground just ahead of it, on the beat. At the end the colour drains, everything folds flat and the page heals on "Koo.".

## Shared film-only tools (in film/harness, never in src/)

1. `popup.mjs` (Home session builds, others import). Patch every material in the scene with onBeforeCompile (and matching depth materials so shadows follow):
   - uniforms: `uPopC` (vec3 wave centre), `uPopR` (radius of the standing world), `uPopSoft` (band width), `uPopGround` (island surface height), `uPaper` (paper colour #F4F1EA).
   - vertex: g = 1 - smoothstep(uPopR - uPopSoft, uPopR, distance(world.xz, uPopC.xz)); height above ground is multiplied by backOut(g) (overshoot about 8%, so things land with a small bounce).
   - fragment: colour = mix(paper white with soft shading, real colour, smoothstep(0.55, 1.0, g)). Things rise as white paper, then take ink.
   - People, vehicles, water: same treatment; water fades from paper to water.
   - API: `popup.set({centre, radius, soft})` per frame from the shot table; `popup.off()` = normal world.
   - The band stays 6 to 12 m AHEAD of the camera along its heading, so the viewer always sees things standing up in the middle distance, never popping at the lens. Radius steps outward on beats (13.95 frames at 30 fps), eased over 5 frames, not a constant creep.
2. `letters.mjs`: giant paper cut-out letters standing in the world as location titles (HOME, STANFORD, KAPPA SIGMA, SEOUL), same serif as the page's "Koo.", white paper with a thin shadow, popping up with the same wave one letter per sixteenth. The camera flies between or over them. One title per place, on a bar line.
3. Flat-paper state for the wide of all three islands: radius 0, so each island is a white relief on the paper-coloured sky.

## Rules that still hold
Real page rip from the site at both ends. Level camera, straight line or one arc, check() passes. No invented circles or flat-colour holds. One train shot. Sequences join by straight cuts on the beat or by a pop-up wave crossing the frame. Same bar grid and frame counts as film/RINGS.md.

## Transitions: every join is different (owner: "a variety of different transitions ... to be creative you need to be diverse and clever")

The pop-up wave is the frame of the film (open, close, one moment per place), NOT the join between places. No transition type is used twice.

| # | Join | Transition | Owner |
|---|---|---|---|
| 1 | Page -> world | The site's real page rip | paper |
| 2 | Flat paper -> living world | Pop-up wave, three islands stand up on bar 2 | home |
| 3 | Home street -> train | The real train crosses the lens at 1 m and wipes the frame; behind it we are riding its nose | home |
| 4 | Train -> Stanford | Train into the real tunnel (or its own steam if no tunnel is on the line); the light at the far end grows and is the sky we are falling through beside Hoover Tower | home out, stanford in |
| 5 | Stanford -> sports | Split screen: six live panels slam in one per beat (one sport each, all moving), then the rowing panel pushes the others off and fills the frame | sports |
| 6 | Sport -> sport | Object lock match cuts (ball/board/shuttle at same screen spot and size) | sports |
| 7 | Sports -> Ksig | Golf ball drops into the real hole; the dark is the inside of the red pong cup | sports out, ksig in |
| 8 | Ksig -> jet | Strobe flash-forward: on the last 4 beats 2-frame flashes of the jet cut into the party strobes, twice as often each beat, until the jet stays | director in assembly |
| 9 | Jet -> Korea | Jet wing sweeps across the lens; Korea is behind it | korea-day |
| 10 | Korea day -> night | Time-lapse on one street run: sun drops in one bar, neon signs switch on one per sixteenth | korea-night |
| 11 | Seoul -> rooms | The real moon fills the frame white; the white is the sheet in the typewriter and letters hammer onto it | korea-night out, reveal in |
| 12 | Room -> room | Through the screens: push into a monitor/sheet/pad and the next room is what is on it | reveal |
| 13 | World -> page | Colour drains, the three islands fold flat, the real rip plays backwards and heals | reveal + paper |

Graphics: paper-letter place titles (letters.mjs). In the reveal only: thin hairline callouts with small serif captions tracked to real objects, saying what each thing really is in the portfolio (text taken from the site's own content, never invented).
