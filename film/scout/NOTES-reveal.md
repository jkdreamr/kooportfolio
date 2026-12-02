# reveal session: how the live state is driven (verified in previews)
- Beat Lab: `__qa.games.music.act("start")`, click sheet buttons "Stop" then "Cloud Trap" (128 BPM = 28.125 f/beat), then after the
  freeze `act("start")` + `act("seek", state().grid.countIn)`; pads at room-local z=-2, x=(i-1.5)*spacing, lit pad scales 1.22, a white
  ball bounces on the lit pad. The game clock is performance.now, so it follows the film's virtual clock.
- Go: click "Play Go", radio "Local", then `button[role=gridcell]` index row*9+col; board centre room-local [-1.5, 1.45, -3], pitch 0.55.
  Clicks made inside `frame()` show one frame later.
- Kitchen: click "Play Kitchen", "Skip practice", loop on `__qa.games.kitchen.state().next` (grill/tick/add). The game hides the room and
  draws its own stage at y=1000 (grill x=-1.7, board x=1.7, z=0.4).
- Hide the avatar: traverse the scene and hide `village-player`; set cam near 0.5 / far 4000 in a `__film.hooks` function.
- Room dividers: low wall along x with open archways at x=-7 and x=7 (3.2 wide): music z=6, writing z=-9.25, go z=4.75.
- render.mjs resumes from frames on disk: delete the output directory before re-rendering a stateful shot.
