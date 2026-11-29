import { describe, expect, it } from "vitest";
import { applyKick, botInput, botMemory, createGame, hashGame, KICK_NOISE, leadPoint, newInput, SAFETY, step, T1, VS_BOX_MAX, VS_BOX_MIN, VS_DRIVES, VS_LUNGE_DOWN_S, VS_LUNGE_S, VS_RIVAL, VS_SNAP_S, type GameState, type TickInput } from "../../src/game/core/football";
import { botKick } from "./sim";

type Safety = "still" | "deep" | "first";
/** Scripted safeties for the balance table: stand still, shadow the deepest route, sit on the first read. */
function safetyBot(s: GameState, kind: Safety, out: TickInput) {
  out.moveX = out.moveY = 0;
  out.action = 0;
  out.sprint = false;
  if (kind === "still") return out;
  let tx: number, ty: number;
  if (s.phase === "run" && s.carrier >= 0) {
    tx = s.x[s.carrier];
    ty = s.y[s.carrier];
  } else if (s.phase === "air") {
    tx = s.ball[5];
    ty = s.ball[6];
  } else {
    let i = T1;
    if (kind === "deep") for (let k = T1; k < T1 + 4; k++) if (s.y[k] > s.y[i]) i = k;
    const l = leadPoint(s, i);
    tx = l[0];
    ty = l[1] + 2;
  }
  const dx = tx - s.x[SAFETY],
    dy = ty - s.y[SAFETY],
    d = Math.hypot(dx, dy);
  if (d > 0.3) {
    out.moveX = dx / d;
    out.moveY = dy / d;
  }
  out.sprint = s.phase === "run";
  if (s.phase === "run" && d < 2.4) out.action = 1;
  return out;
}

function playVersus(seed: number, kind: Safety, first: 0 | 1 = 0) {
  const s = createGame({ seed, rival: VS_RIVAL, mode: "versus", first });
  const mem = botMemory(seed),
    inp = newInput(),
    def = newInput();
  let r = seed * 7 + 1;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  let rivalSeen = false;
  for (let n = 0; n < 400_000 && s.phase !== "over"; n++) {
    if (s.phase === "kick") {
      applyKick(s, botKick(s, KICK_NOISE.firstRead, rnd));
      continue;
    }
    if (s.phase === "rival") rivalSeen = true;
    step(s, botInput("firstRead", s, mem, inp), safetyBot(s, kind, def));
  }
  return { s, rivalSeen };
}

describe("local versus: three drives each", () => {
  it("possession flips after a touchdown and the right player scores 7", () => {
    const s = createGame({ seed: 3, rival: VS_RIVAL, mode: "versus", debug: { ballOn: 98 } });
    expect(s.poss).toBe(0);
    s.phase = "dead";
    s.end = "td";
    s.t = 9;
    step(s, newInput());
    expect(s.score[0]).toBe(7);
    expect(s.poss).toBe(1);
    expect(s.los).toBe(25);
    expect(s.drive).toBe(1);
    s.phase = "dead";
    s.end = "td";
    s.t = 9;
    step(s, newInput());
    expect(s.score[1]).toBe(7);
    expect(s.poss).toBe(0);
  });
  it("a safety gives 2 to the defence; a pick and downs end the drive; a field goal scores 3", () => {
    const s = createGame({ seed: 3, rival: VS_RIVAL, mode: "versus", first: 1 });
    s.phase = "dead";
    s.end = "safety";
    s.t = 9;
    step(s, newInput());
    expect(Array.from(s.score)).toEqual([2, 0]);
    expect(s.poss).toBe(0);
    s.phase = "dead";
    s.end = "pick";
    s.t = 9;
    step(s, newInput());
    expect(s.poss).toBe(1);
    s.down = 4;
    s.toGo = 5;
    s.phase = "dead";
    s.end = "tackle";
    s.spot = s.los + 1;
    s.t = 9;
    step(s, newInput());
    expect(s.poss).toBe(0);
    s.phase = "kick";
    s.kick = "fg";
    applyKick(s, "Good");
    expect(s.score[0]).toBe(5);
    expect(s.poss).toBe(1);
  });
  it("4th down: no punts in versus (a punt call goes for it)", () => {
    const s = createGame({ seed: 3, rival: VS_RIVAL, mode: "versus", debug: { down: 4, ballOn: 40 } });
    expect(s.phase).toBe("fourth");
    step(s, { ...newInput(), pick: 3 });
    expect(s.phase).toBe("presnap");
    expect(s.poss).toBe(0);
    expect(s.los).toBe(40);
  });
  it("ends after 3 drives each when unlevel, overtime when level, a draw after 3 overtime rounds; never the rival ticker", () => {
    const s = createGame({ seed: 3, rival: VS_RIVAL, mode: "versus" });
    const end = (pts: number) => {
      s.phase = "dead";
      s.end = pts ? "td" : "pick";
      s.t = 9;
      step(s, newInput());
    };
    for (let d = 0; d < 2 * VS_DRIVES; d++) end(0);
    expect(s.phase).not.toBe("over");
    expect(s.los).toBe(75);
    for (let d = 0; d < 6; d++) end(d % 2 === 0 ? 1 : 1);
    expect(s.phase).toBe("over");
    expect(s.score[0]).toBe(s.score[1]);
    const u = createGame({ seed: 4, rival: VS_RIVAL, mode: "versus" });
    for (let d = 0; d < 2 * VS_DRIVES; d++) {
      u.phase = "dead";
      u.end = d === 1 ? "td" : "pick";
      u.t = 9;
      step(u, newInput());
    }
    expect(u.phase).toBe("over");
    expect(Array.from(u.score)).toEqual([0, 7]);
    for (const k of ["still", "deep", "first"] as const) expect(playVersus(5, k).rivalSeen).toBe(false);
  });
  it("the safety obeys only the defence input, inside the pre-snap box; lunge then down; auto-snap at 15 s", () => {
    const s = createGame({ seed: 8, rival: VS_RIVAL, mode: "versus" });
    const y0 = s.y[SAFETY],
      qb = s.x[0];
    const def = { ...newInput(), moveY: 1 };
    for (let n = 0; n < 600; n++) step(s, { ...newInput(), moveX: 1 }, def);
    expect(s.x[0]).toBe(qb);
    expect(s.y[SAFETY]).toBeGreaterThan(y0);
    expect(s.y[SAFETY]).toBeLessThanOrEqual(s.los + VS_BOX_MAX + 1e-9);
    def.moveY = -1;
    for (let n = 0; n < 240; n++) step(s, newInput(), def);
    expect(s.y[SAFETY]).toBeGreaterThanOrEqual(s.los + VS_BOX_MIN - 1e-9);
    expect(s.phase).toBe("presnap");
    // 14 s so far: the 15 s clock snaps it with nobody pressing anything.
    let n = 0;
    while (s.phase === "presnap" && n < 600) {
      step(s, newInput(), newInput());
      n++;
    }
    expect(s.phase).toBe("live");
    expect(Math.abs((840 + n) / 60 - VS_SNAP_S)).toBeLessThan(0.05);
    step(s, newInput(), { ...newInput(), action: 1 });
    expect(s.defLunge).toBeGreaterThan(0);
    for (let n = 0; n < Math.ceil(VS_LUNGE_S * 60) + 1; n++) step(s, newInput(), newInput());
    expect(s.defDown).toBeGreaterThan(0);
    expect(s.state[SAFETY]).toBe(2);
    for (let n = 0; n < Math.ceil(VS_LUNGE_DOWN_S * 60) + 1 && s.phase === "live"; n++) step(s, newInput(), newInput());
    if (s.phase === "live") expect(s.state[SAFETY]).toBe(0);
  });
  it("replays: the same inputs give the same hash", () => {
    expect(hashGame(playVersus(9, "deep").s)).toBe(hashGame(playVersus(9, "deep").s));
  });
  // The offence bot is firstRead (throws to its first read, like a person
  // would): openMan never misses an open man and, with no clock, scores on
  // ~95% of drives (6.5 points per drive) whatever the safety does.
  it("balance: points per drive 1.5–4.5 against every scripted safety, lower against a human-like one", () => {
    const ppd: Record<Safety, number> = { still: 0, deep: 0, first: 0 };
    const N = 30;
    for (const k of ["still", "deep", "first"] as const) {
      let pts = 0,
        drives = 0;
      for (let i = 0; i < N; i++) {
        const { s } = playVersus(100 + i, k, (i % 2) as 0 | 1);
        pts += s.score[0] + s.score[1];
        drives += s.drive;
      }
      ppd[k] = pts / drives;
    }
    console.log("versus points per drive", JSON.stringify(ppd));
    for (const k of ["still", "deep", "first"] as const) {
      expect(ppd[k]).toBeGreaterThanOrEqual(1.5);
      expect(ppd[k]).toBeLessThanOrEqual(4.5);
    }
    expect(Math.min(ppd.deep, ppd.first)).toBeLessThan(ppd.still);
  }, 300_000);
});
