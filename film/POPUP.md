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
