# Treatment v2

The owner rejected v1 ("it's just zoom ins of different parts") and asked for street fly-throughs and for the reference studies to be copied directly. v1 ignored the research. v2 is built from it; every shot in `timeline.mjs` names its source sequence. Read the cited section before building a shot:

- `research/last-boring-slide/REPORT.md` sections 2 (scene by scene), 4 (transitions as `transition(texA, texB, p)`), 7 (S6 departure board, S7 thirty steps, S8 select all).
- `research/refs-game-trailers/REPORT.md` sections 5 (Evil Genius 2 descent), 7 (Zelda fall), 12 (Ratchet tears), 13, 14.
- `research/refs-beyond-gaming/REPORT.md` sections 2 (Right Up Our Alley), 5 (Star Guitar), 8.
- `research/refs-style-music-edit/REPORT.md` section 7 (rules).

Rules
1. The camera flies: low, fast, close, level (see the camera rule below). No slow push-ins, no slow orbits, no locked wides. If a frame could be a postcard it is too far or too slow.
2. Interiors are entered in motion through the real door from the street. No room portraits.
3. Physical wipes only (paper, a body, a door frame, a carriage). No dissolves.
4. Cuts on the bar, half bar or beat. Leave every shot moving; match direction and speed over cuts.
5. Real engine only. Film-layer devices (line collapse, departure-board flaps, paper tears; the selection box and typed panel were cut by the owner) are compositing passes over real frames, kept under `film/comp/`, owned by the paper session.
6. No UI, markers, URLs. Text only on the page, and on world surfaces.

## Camera rule (owner, after the v2 previews: "why does it go side to side so much")

- No roll; the horizon is level in every frame. Any earlier line asking for banking is withdrawn.
- A shot is a straight line or one arc; the heading turns one way only and never back.
- The lens looks along the smoothed direction of travel or holds one subject.
- Constant speed or one ease. Speed reads from being low and close, not from turning.
- Every camera table passes `check()` in `film/harness/steady.mjs`; every preview is measured with `film/qa/sway.py`.
