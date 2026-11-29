import { describe, expect, it } from "vitest";
import { newRound, reduce, replay, type Round } from "../../src/game/core/golf/round";
import { botShot } from "../../src/game/core/golf/bot";
import { mulberry32 } from "../../src/game/core/golf/wind";
import { COURSES } from "../../src/game/core/golf/courses";

function play(r: Round, seed: number) {
  const rng = mulberry32(seed);
  const phases = new Set<string>();
  for (let guard = 0; r.phase !== "done" && guard < 600; guard++) {
    phases.add(r.phase);
    if (r.phase === "intro") r = reduce(r, { type: "skipIntro" });
    else if (r.phase === "address") r = reduce(r, { type: "shot", input: botShot(r, r.players[r.turn].kind === "bot" ? "steady" : "sensible", rng) });
    else if (r.phase === "flight") r = reduce(r, { type: "settled" });
    else r = reduce(r, { type: "next" });
  }
  return { r, phases };
}
const holes = COURSES.stanford.holes.map((_, i) => i);

describe("golf round reducer (PLAN_GOLF §4.10)", () => {
  it("walks intro → address → flight → rest/holed → card → done", () => {
    const { r, phases } = play(newRound({ course: "stanford", mode: "full", seed: 9, holes, pins: holes.map(() => 1) }), 3);
    expect(r.phase).toBe("done");
    for (const p of ["intro", "address", "flight", "holed", "card"]) expect(phases.has(p), p).toBe(true);
    expect(r.players[0].card.every((s) => s !== null && s >= 1)).toBe(true);
  });
  it("replays exactly from seed + log", () => {
    const start = newRound({ course: "stanford", mode: "full", seed: 21, holes, pins: holes.map(() => 2) });
    const { r } = play(start, 8);
    const again = replay(start, r.log);
    expect(again.players[0].card).toEqual(r.players[0].card);
    expect(again.log.map((s) => s.rest)).toEqual(r.log.map((s) => s.rest));
  });
  it("two players: the one farther from the hole plays; a bot uses the same actions", () => {
    let r = newRound({
      course: "stanford",
      mode: "full",
      seed: 4,
      holes: [0],
      pins: [1],
      players: [
        { id: "a", name: "A" },
        { id: "b", name: "B", kind: "bot" },
      ],
    });
    r = reduce(r, { type: "skipIntro" });
    const rng = mulberry32(2);
    for (let i = 0; i < 6 && r.phase !== "holed"; i++) {
      if (r.phase === "address") {
        const pin = COURSES.stanford.holes[0].pins[1];
        const far = Math.max(...r.players.filter((p) => !p.holed).map((p) => Math.hypot(p.ball.x - pin[0], p.ball.z - pin[1])));
        const me = r.players[r.turn];
        expect(Math.hypot(me.ball.x - pin[0], me.ball.z - pin[1])).toBeCloseTo(far, 6);
        r = reduce(r, { type: "shot", input: botShot(r, "steady", rng) });
      } else r = reduce(r, r.phase === "flight" ? { type: "settled" } : { type: "next" });
    }
    expect(new Set(r.log.map((s) => s.player)).size).toBe(2);
  });
});
