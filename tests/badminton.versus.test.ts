import { describe, expect, it } from "vitest";
import { canReturnBadminton, newBadmintonGame, stepBadminton, type BadmintonGame, type BadmintonInput } from "../src/game/core/badminton";

const pad = (o: Partial<BadmintonInput> = {}): BadmintonInput => ({ x: 0, z: 0, swing: false, aim: 0, shot: "clear", ...o });
const idle = pad();
function run(g: BadmintonGame, seconds: number, a = idle, b = idle) {
  for (let i = 0; i < Math.ceil(seconds * 120); i++) stepBadminton(g, a, 1 / 120, b);
}
/** A rally state: the shuttle at (x, y, z), last hit by `by`. */
function rally(g: BadmintonGame, by: "player" | "opponent", x: number, y: number, z: number) {
  g.phase = "rally";
  g.lastHit = by;
  Object.assign(g.shuttle, { x, y, z, vx: 0, vy: 0, vz: 0 });
}

/** A 600-step scripted single-player game, hashed (the solo path must never change). */
function soloHash() {
  const g = newBadmintonGame();
  const input: BadmintonInput = { x: 0, z: 0, swing: false, aim: 0, shot: "clear" };
  let h = 0;
  const mix = (v: number) => (h = (Math.imul(h ^ Math.round(v * 1000), 2654435761) >>> 0));
  for (let i = 0; i < 600; i++) {
    const s = g.shuttle;
    input.x = Math.sign(s.x - g.player.x) * (Math.abs(s.x - g.player.x) > 0.2 ? 1 : 0);
    input.z = s.z > 0 ? Math.sign(s.z + 0.6 - g.player.z) : Math.sign(5.7 - g.player.z);
    input.swing = i % 7 === 0;
    input.aim = ((i >> 5) % 3) - 1 as -1 | 0 | 1;
    input.shot = (["clear", "drop", "smash"] as const)[(i >> 6) % 3];
    stepBadminton(g, input, 1 / 30);
    for (const v of [g.player.x, g.player.z, g.opponent.x, g.opponent.z, s.x, s.y, s.z, g.score[0], g.score[1], g.rally]) mix(v);
  }
  return { h, score: [...g.score], longest: g.longestRally, message: g.message };
}
export { soloHash };

describe("badminton versus", () => {
  it("P1 input moves only the near player, P2 input only the far one", () => {
    const g = newBadmintonGame(true);
    rally(g, "player", 0, 6, -2);
    g.shuttle.vy = 0.01;
    const p = { ...g.player },
      o = { ...g.opponent };
    stepBadminton(g, pad({ x: 1 }), 0.05, idle);
    expect(g.player.x).toBeGreaterThan(p.x);
    expect(g.opponent).toMatchObject({ x: o.x, z: o.z });
    const p2 = { ...g.player };
    stepBadminton(g, idle, 0.05, pad({ x: -1, z: -1 }));
    expect(g.player).toMatchObject({ x: p2.x, z: p2.z });
    expect(g.opponent.x).toBeLessThan(o.x);
    expect(g.opponent.z).toBeLessThan(o.z);
  });

  it("keeps Player 2 inside the mirrored half", () => {
    const g = newBadmintonGame(true);
    rally(g, "player", 0, 9, -2);
    g.shuttle.vy = 3;
    run(g, 1, idle, pad({ z: 1 }));
    expect(g.opponent.z).toBeCloseTo(-0.75, 5);
    run(g, 0.2, idle, pad({ z: -1 }));
    run(g, 2.5, idle, pad({ x: 1, z: -1 }));
    expect(g.opponent.x).toBeLessThanOrEqual(3.9);
    expect(g.opponent.z).toBeGreaterThanOrEqual(-8.3);
  });

  it("a far serve waits for Player 2's swing (no AI timer)", () => {
    const g = newBadmintonGame(true);
    g.server = "opponent";
    run(g, 4);
    expect(g.phase).toBe("ready");
    stepBadminton(g, idle, 1 / 120, pad({ swing: true }));
    expect(g.phase).toBe("rally");
    expect(g.lastHit).toBe("opponent");
    expect(g.shuttle.vz).toBeGreaterThan(0);
  });

  it("Player 2 returns only inside the mirrored window, with their own cooldown", () => {
    const g = newBadmintonGame(true);
    rally(g, "player", 0, 2, -5.4);
    g.opponent.x = 0;
    g.opponent.z = -5.7;
    expect(canReturnBadminton(g, "opponent")).toBe(true);
    expect(canReturnBadminton(g)).toBe(false);
    g.shuttle.z = 0.5; // on P1's side
    expect(canReturnBadminton(g, "opponent")).toBe(false);
    g.shuttle.z = -5.4;
    g.shuttle.y = 5; // too high
    expect(canReturnBadminton(g, "opponent")).toBe(false);
    g.shuttle.y = 2;
    g.opponentCooldown = 0.1;
    expect(canReturnBadminton(g, "opponent")).toBe(false);
    g.opponentCooldown = 0;
    g.playerCooldown = 0.2; // P1's cooldown never blocks P2
    expect(canReturnBadminton(g, "opponent")).toBe(true);
  });

  it("swings cool down per side", () => {
    const g = newBadmintonGame(true);
    rally(g, "player", 0, 8, -2);
    g.shuttle.vy = 2;
    stepBadminton(g, pad({ swing: true }), 1 / 120, pad({ swing: true }));
    expect(g.playerCooldown).toBeGreaterThan(0.2);
    expect(g.opponentCooldown).toBeGreaterThan(0.2);
    run(g, 0.3);
    expect(g.playerCooldown).toBe(0);
    expect(g.opponentCooldown).toBe(0);
  });

  it("P1 clear, P2 smash, floor on P1's side: Player 2's point", () => {
    const g = newBadmintonGame(true);
    stepBadminton(g, pad({ swing: true }), 1 / 120, idle); // P1 serves a clear
    expect(g.lastHit).toBe("player");
    // P2 walks under it and swings (a smash, or a clear when it is low).
    let hit = false;
    for (let i = 0; i < 600 && !hit; i++) {
      const s = g.shuttle;
      const dx = s.x + s.vx * 0.4 - g.opponent.x,
        dz = s.z + s.vz * 0.4 - g.opponent.z;
      const go = pad({ x: Math.abs(dx) > 0.1 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.1 ? Math.sign(dz) : 0 });
      const swing = canReturnBadminton(g, "opponent");
      stepBadminton(g, idle, 1 / 120, { ...go, swing, shot: "smash", aim: 1 });
      hit = g.lastHit === "opponent";
    }
    expect(hit).toBe(true);
    run(g, 3);
    expect(g.score).toEqual([0, 1]);
    expect(g.message).toMatch(/P2 point/);
    expect(g.server).toBe("opponent");
  });

  it("the return window is mirror-symmetric", () => {
    const a = newBadmintonGame(true),
      b = newBadmintonGame(true);
    for (const x of [-3, -1, 0, 1.2, 3])
      for (const y of [0.3, 0.6, 2, 4.6, 5])
        for (const z of [0.1, 0.5, 3, 6, 8])
          for (const dx of [-1.5, 0, 1]) {
            rally(a, "opponent", x, y, z);
            a.player.x = x + dx;
            a.player.z = z + 0.5;
            rally(b, "player", x, y, -z);
            b.opponent.x = x + dx;
            b.opponent.z = -(z + 0.5);
            expect(canReturnBadminton(b, "opponent")).toBe(canReturnBadminton(a));
          }
  });

  it("single-player path unchanged", () => {
    expect(soloHash()).toEqual({ h: 307692876, longest: 11, message: "In! · Your point", score: [2, 0] });
  });
});
