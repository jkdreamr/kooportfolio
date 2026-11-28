import { describe, expect, it } from "vitest";
import {
  applyKick,
  createGame,
  DEAD_S,
  DT,
  EV_FIRST_DOWN,
  fgYards,
  fourthDownOptions,
  hashGame,
  newInput,
  punt,
  QB,
  QUARTER_S,
  RUNOFF_S,
  step,
  T1,
  type GameState,
  type TickInput,
} from "../../src/game/core/football";
import { settle } from "../../src/game/core/football/drive";

const input = newInput();
/** Ends the current play as `end` at y, then settles it. */
function endPlay(s: GameState, end: GameState["end"], spot: number, stopped = false) {
  s.phase = "dead";
  s.end = end;
  s.spot = spot;
  s.stopped = stopped;
  s.carrier = T1;
  settle(s);
}
function ticks(s: GameState, n: number, i: TickInput = input) {
  for (let k = 0; k < n; k++) step(s, i);
}

describe("downs, scores, clock", () => {
  it("a 10-yard gain is a first down; a short gain uses a down", () => {
    const s = createGame({ seed: 1 });
    expect([s.down, s.toGo, s.los]).toEqual([1, 10, 25]);
    endPlay(s, "tackle", 29);
    expect([s.down, s.toGo, s.los]).toEqual([2, 6, 29]);
    endPlay(s, "tackle", 36);
    expect([s.down, s.toGo, s.los]).toEqual([1, 10, 36]);
    expect(Array.from(s.events.slice(0, s.eventCount))).toContain(EV_FIRST_DOWN);
  });
  it("goal to go near the end zone", () => {
    const s = createGame({ seed: 1, debug: { ballOn: 94 } });
    expect(s.toGo).toBe(6);
  });
  it("a touchdown scores 6 and asks for the PAT; a good PAT adds 1 and the rival drives", () => {
    const s = createGame({ seed: 1 });
    endPlay(s, "td", 100, true);
    expect(s.score[0]).toBe(6);
    expect(s.phase).toBe("kick");
    expect(s.kick).toBe("pat");
    applyKick(s, "Good");
    expect(s.score[0]).toBe(7);
    expect(s.phase).toBe("rival");
  });
  it("a safety gives the rival 2", () => {
    const s = createGame({ seed: 1, debug: { ballOn: 3 } });
    endPlay(s, "safety", 0, true);
    expect(s.score[1]).toBe(2);
    expect(s.phase).toBe("rival");
  });
  it("out of bounds stops the clock; a tackle in bounds runs off RUNOFF_S", () => {
    const s = createGame({ seed: 1 });
    const c = s.clock;
    endPlay(s, "out", 30, true);
    expect(s.clock).toBe(c);
    endPlay(s, "tackle", 32);
    expect(s.clock).toBeCloseTo(c - RUNOFF_S);
  });
  it("a sack is spotted where the QB went down", () => {
    const s = createGame({ seed: 4, rival: 5 });
    step(s, { ...newInput(), snap: true });
    // Let the rushers through.
    for (let k = 0; k < 60 * 8 && s.phase === "live"; k++) step(s, input);
    expect(s.end).toBe("sack");
    expect(s.spot).toBeLessThan(25);
    ticks(s, Math.ceil(DEAD_S / DT) + 1);
    expect(s.los).toBeCloseTo(s.spot, 5);
    expect(s.down).toBe(2);
  });
  it("the quarter rolls at 0:00, and a play in progress finishes", () => {
    const s = createGame({ seed: 2, debug: { clock: 0.5 } });
    step(s, { ...newInput(), snap: true });
    ticks(s, 60);
    expect(s.clock).toBe(0);
    expect(["live", "air", "run", "dead"]).toContain(s.phase);
    for (let k = 0; k < 60 * 20 && s.quarter === 1; k++) step(s, input);
    expect(s.quarter).toBe(2);
    expect(s.clock).toBeGreaterThan(QUARTER_S - 1);
  });
  it("4th down: options, a field goal from range, a punt, turnover on downs", () => {
    const s = createGame({ seed: 3, debug: { down: 4, ballOn: 68, toGo: 6 } });
    expect(s.phase).toBe("fourth");
    expect(fourthDownOptions(s).fieldGoal).toBe(fgYards(68));
    expect(fgYards(68)).toBe(49);
    step(s, { ...newInput(), pick: 2 });
    expect(s.phase).toBe("kick");
    expect(s.kick).toBe("fg");
    applyKick(s, "Good");
    expect(s.score[0]).toBe(3);
    const far = createGame({ seed: 3, debug: { down: 4, ballOn: 30 } });
    expect(fourthDownOptions(far).fieldGoal).toBeNull();
    punt(far);
    expect(far.phase).toBe("rival");
    const go = createGame({ seed: 3, debug: { down: 4, ballOn: 50, toGo: 5 } });
    step(go, { ...newInput(), pick: 1 });
    expect(go.phase).toBe("presnap");
    endPlay(go, "tackle", 52);
    expect(go.phase).toBe("rival");
    expect(go.stats.turnovers).toBe(1);
  });
  it("a tie after Q4 goes to one 42-yard kick", () => {
    const s = createGame({ seed: 5, debug: { quarter: 4, clock: 0.1, score: [7, 7] } });
    endPlay(s, "tackle", 27);
    expect(s.phase).toBe("kick");
    expect(s.kick).toBe("tie");
    expect(s.kickYards).toBe(42);
    applyKick(s, "Wide left");
    expect(s.phase).toBe("over");
    expect(s.tieWon).toBe(false);
  });
  it("the QB crossing the line becomes a runner and cannot throw", () => {
    const s = createGame({ seed: 6 });
    step(s, { ...newInput(), snap: true });
    const up = { ...newInput(), moveY: 1, moveX: -1, sprint: true };
    for (let k = 0; k < 120 && s.phase === "live"; k++) step(s, up);
    if (s.phase === "run") {
      expect(s.carrier).toBe(QB);
      step(s, { ...newInput(), throwTarget: 1 });
      expect(s.phase).not.toBe("air");
    }
  });
});

describe("determinism and allocation", () => {
  it("the same seed and inputs give the same hash", () => {
    const a = createGame({ seed: 9 }),
      b = createGame({ seed: 9 });
    const i = { ...newInput(), snap: true };
    for (let k = 0; k < 600; k++) {
      i.moveX = Math.sin(k / 30);
      step(a, i);
      step(b, i);
    }
    expect(hashGame(a)).toBe(hashGame(b));
  });
  it("step returns the same state, keeps every typed array and never grows the event buffer", () => {
    const s = createGame({ seed: 11, rival: 2 });
    const arrays = [s.x, s.y, s.vx, s.vy, s.state, s.timer, s.anim, s.ball, s.events, s.score, s.rng];
    const lens = arrays.map((a) => a.length);
    const i = newInput();
    for (let k = 0; k < 10_000; k++) {
      i.snap = k % 3 === 0;
      i.throwTarget = k % 97 === 50 ? 1 + (k % 4) : -2;
      i.moveX = Math.sin(k / 40);
      i.pick = s.phase === "fourth" ? 3 : -1;
      if (s.phase === "kick") applyKick(s, "Good");
      expect(step(s, i)).toBe(s);
      if (s.phase === "over") break;
    }
    expect([s.x, s.y, s.vx, s.vy, s.state, s.timer, s.anim, s.ball, s.events, s.score, s.rng]).toEqual(arrays);
    arrays.forEach((a, n) => expect(a.length).toBe(lens[n]));
    expect(s.events.length).toBe(32);
  });
});
