/** Local quick singles. Court units are enlarged for the village's toy scale. */
export const BADMINTON = {
  halfWidth: 3.4,
  halfLength: 8.5,
  net: 2.05,
  floor: 0.2,
  gravity: 7.5,
  winningScore: 7,
} as const;
export type BadmintonSide = "player" | "opponent";
export type BadmintonShot = "clear" | "drop" | "smash";
export type BadmintonInput = {
  x: number;
  z: number;
  swing: boolean;
  aim: -1 | 0 | 1;
  shot: BadmintonShot;
};
export type BadmintonGame = {
  phase: "ready" | "rally" | "point" | "over";
  player: { x: number; z: number; swing: number };
  opponent: { x: number; z: number; swing: number };
  shuttle: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
  };
  score: [number, number];
  server: BadmintonSide;
  lastHit: BadmintonSide;
  winner: BadmintonSide | null;
  rally: number;
  longestRally: number;
  pointTime: number;
  playerCooldown: number;
  flightTime: number;
  message: string;
  /** The last line call, kept through the point pause for the court's highlight. */
  call: { kind: BadmintonCall; x: number; z: number };
  /** Local versus: the far side is Player 2 (no AI, its own swing cooldown). */
  versus: boolean;
  opponentCooldown: number;
};
export type BadmintonCall = "none" | "in" | "out" | "net" | "short";
/** Where the shuttle comes down if nobody touches it (see predictBadmintonLanding). */
export type BadmintonLanding = {
  active: boolean;
  x: number;
  z: number;
  /** Seconds until contact. */
  time: number;
  net: boolean;
  inBounds: boolean;
  side: BadmintonSide;
  /** Who wins the point if it lands untouched. */
  winner: BadmintonSide;
};
export function newBadmintonGame(versus = false): BadmintonGame {
  return {
    phase: "ready",
    player: { x: 0, z: 5.7, swing: 0 },
    opponent: { x: 0, z: -5.7, swing: 0 },
    shuttle: { x: 0, y: 1.5, z: 5.3, vx: 0, vy: 0, vz: 0 },
    score: [0, 0],
    server: "player",
    lastHit: "player",
    winner: null,
    rally: 0,
    longestRally: 0,
    pointTime: 0,
    playerCooldown: 0,
    flightTime: 0,
    message: versus ? "P1 serves" : "Your serve",
    call: { kind: "none", x: 0, z: 0 },
    versus,
    opponentCooldown: 0,
  };
}
export const newBadmintonLanding = (): BadmintonLanding => ({
  active: false,
  x: 0,
  z: 0,
  time: 0,
  net: false,
  inBounds: true,
  side: "player",
  winner: "player",
});

const inCourt = (x: number, z: number) =>
  Math.abs(x) <= BADMINTON.halfWidth && Math.abs(z) <= BADMINTON.halfLength;

/**
 * The untouched flight's end, in closed form. Between hits the shuttle is
 * ballistic (x, z linear; y the exact quadratic the substeps integrate), and
 * stepBadminton resolves floor contact at the same exact instant, so the
 * marker and the call always agree. Writes into `out`; no allocation.
 */
export function predictBadmintonLanding(
  game: BadmintonGame,
  out: BadmintonLanding,
): BadmintonLanding {
  const s = game.shuttle,
    g = BADMINTON.gravity;
  out.active =
    game.phase === "rally" && (s.vx !== 0 || s.vy !== 0 || s.vz !== 0);
  if (!out.active) return out;
  const time =
    (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * g * (s.y - BADMINTON.floor)))) / g;
  const tn = s.vz !== 0 ? -s.z / s.vz : -1;
  out.net =
    s.z !== 0 &&
    tn > 0 &&
    tn < time &&
    s.y + s.vy * tn - 0.5 * g * tn * tn <= BADMINTON.net;
  out.time = out.net ? tn : time;
  out.x = s.x + s.vx * out.time;
  out.z = out.net ? 0 : s.z + s.vz * out.time;
  out.inBounds = !out.net && inCourt(out.x, out.z);
  out.side = out.z > 0 || (out.net && s.z > 0) ? "player" : "opponent";
  const correctHalf = game.lastHit === "player" ? out.z < 0 : out.z > 0;
  out.winner =
    out.inBounds && correctHalf ? game.lastHit : other(game.lastHit);
  return out;
}
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const other = (side: BadmintonSide): BadmintonSide =>
  side === "player" ? "opponent" : "player";

/** Shared by the racket and its timing cue so a lit cue always means a legal hit.
 * `"opponent"` is the mirrored test for Player 2 in local versus. */
export function canReturnBadminton(game: BadmintonGame, side: BadmintonSide = "player"): boolean {
  const s = game.shuttle;
  const me = game[side];
  return (
    game.phase === "rally" &&
    game.lastHit === other(side) &&
    (side === "player" ? game.playerCooldown : game.opponentCooldown) === 0 &&
    (side === "player" ? s.z > 0.25 : s.z < -0.25) &&
    s.y >= 0.5 &&
    s.y <= 4.7 &&
    Math.hypot(s.x - me.x, s.z - me.z) <= 1.65
  );
}

function launch(
  game: BadmintonGame,
  side: BadmintonSide,
  aim: number,
  shot: BadmintonShot,
) {
  const s = game.shuttle;
  // A low contact cannot become a steep smash. The clear remains playable.
  if (shot === "smash" && s.y < 2.5) shot = "clear";
  const sign = side === "player" ? -1 : 1;
  const targetZ = sign * (shot === "drop" ? 2.1 : shot === "smash" ? 5.1 : 7.1);
  const time = shot === "drop" ? 1.35 : shot === "smash" ? 0.88 : 1.85;
  s.vx = (aim * 2.85 - s.x) / time;
  s.vz = (targetZ - s.z) / time;
  s.vy = (0.9 - s.y + 0.5 * BADMINTON.gravity * time * time) / time;
  game.lastHit = side;
  game[side].swing = 0.28;
  if (side === "player") game.playerCooldown = 0.27;
  else if (game.versus) game.opponentCooldown = 0.27;
  game.flightTime = 0;
  game.rally++;
  game.longestRally = Math.max(game.longestRally, game.rally);
  game.message = "";
}

function point(
  game: BadmintonGame,
  side: BadmintonSide,
  reason: string,
  call: BadmintonCall,
) {
  game.call.kind = call;
  game.call.x = game.shuttle.x;
  game.call.z = game.shuttle.z;
  game.score[side === "player" ? 0 : 1]++;
  game.server = side;
  game.pointTime = 0;
  const [you, opponent] = game.score;
  const high = Math.max(you, opponent);
  const won =
    high >= BADMINTON.winningScore &&
    (Math.abs(you - opponent) >= 2 || high >= 11);
  game.phase = won ? "over" : "point";
  game.winner = won ? side : null;
  const name = side === "player" ? "P1" : "P2";
  game.message = game.versus
    ? won
      ? `${name} wins`
      : `${reason} · ${name} point`
    : won
      ? side === "player"
        ? "You win"
        : "Match over"
      : `${reason} · ${side === "player" ? "Your" : "Their"} point`;
  game.shuttle.vx = game.shuttle.vy = game.shuttle.vz = 0;
}

/** Player 2's racket (local versus): the player's rules, mirrored to the far half. */
function stepOpponent(game: BadmintonGame, input: BadmintonInput, swing: boolean, dt: number) {
  const o = game.opponent;
  const length = Math.max(1, Math.hypot(input.x, input.z));
  o.x = clamp(o.x + (input.x / length) * dt * 5.4, -3.9, 3.9);
  o.z = clamp(o.z + (input.z / length) * dt * 5.4, -8.3, -0.75);
  if (swing && game.opponentCooldown === 0) {
    const reachable = canReturnBadminton(game, "opponent");
    o.swing = 0.28;
    game.opponentCooldown = 0.27;
    // Aim is in screen terms for both (world -x is screen left).
    if (reachable) launch(game, "opponent", input.aim, input.shot);
  }
}

/** Mutates only the match passed in; no storage, rendering, or wall-clock reads.
 * With `input2` (local versus) the far side is Player 2 instead of the AI. */
export function stepBadminton(
  game: BadmintonGame,
  input: BadmintonInput,
  elapsed: number,
  input2?: BadmintonInput,
) {
  if (!Number.isFinite(elapsed) || elapsed <= 0 || game.phase === "over")
    return;
  // Fixed-size substeps make net/ground contacts safe even after a dropped frame.
  let remaining = Math.min(elapsed, 0.1);
  let swing = input.swing;
  let swing2 = !!input2?.swing;
  while (remaining > 0.00001) {
    if (game.winner) break;
    const dt = Math.min(1 / 120, remaining);
    remaining -= dt;
    if (game.phase === "point") {
      game.pointTime += dt;
      if (game.pointTime >= 1.4) {
        game.phase = "ready";
        game.rally = 0;
        game.call.kind = "none";
        game.player.x = game.opponent.x = 0;
        game.player.z = 5.7;
        game.opponent.z = -5.7;
        game.message = game.versus
          ? `${game.server === "player" ? "P1" : "P2"} serves`
          : game.server === "player" ? "Your serve" : "Their serve";
      }
      continue;
    }
    game.playerCooldown = Math.max(0, game.playerCooldown - dt);
    if (input2) game.opponentCooldown = Math.max(0, game.opponentCooldown - dt);
    game.player.swing = Math.max(0, game.player.swing - dt);
    game.opponent.swing = Math.max(0, game.opponent.swing - dt);
    if (game.phase === "ready") {
      const server = game[game.server];
      Object.assign(game.shuttle, {
        x: server.x,
        y: 1.7,
        z: server.z + (game.server === "player" ? -0.6 : 0.6),
        vx: 0,
        vy: 0,
        vz: 0,
      });
      if (game.server === "player" ? swing : input2 ? swing2 : (game.pointTime += dt) >= 2.2) {
        game.phase = "rally";
        launch(
          game,
          game.server,
          game.server === "player" ? input.aim : input2 ? input2.aim : game.score[1] % 2 ? -1 : 1,
          "clear",
        );
      }
      swing = swing2 = false;
      continue;
    }
    const length = Math.max(1, Math.hypot(input.x, input.z));
    game.player.x = clamp(
      game.player.x + (input.x / length) * dt * 5.4,
      -3.9,
      3.9,
    );
    game.player.z = clamp(
      game.player.z + (input.z / length) * dt * 5.4,
      0.75,
      8.3,
    );
    const s = game.shuttle;
    if (swing && game.playerCooldown === 0) {
      const reachable = canReturnBadminton(game);
      game.player.swing = 0.28;
      game.playerCooldown = 0.27;
      if (reachable) {
        launch(game, "player", input.aim, input.shot);
      } else if (!input2) {
        game.message =
          game.lastHit !== "opponent" || s.z <= 0.25
            ? "Wait for return"
            : s.y > 4.7
              ? "Too early"
              : s.y < 0.5
                ? "Too late"
                : "Move to shuttle";
      }
    }
    swing = false;
    game.flightTime += dt;
    if (input2) {
      stepOpponent(game, input2, swing2, dt);
      swing2 = false;
    }
    // The opponent tracks the descending contact point, but has finite speed.
    const contactTime = Math.max(
      0,
      (s.vy +
        Math.sqrt(
          Math.max(0, s.vy * s.vy + 2 * BADMINTON.gravity * (s.y - 1.8)),
        )) /
        BADMINTON.gravity,
    );
    const attacking = !input2 && game.lastHit === "player" && game.flightTime > 0.3;
    const recovering = game.lastHit === "opponent" && game.flightTime > 0.65;
    const tx = attacking ? clamp(s.x + s.vx * contactTime, -3.5, 3.5) : 0;
    const tz = attacking ? clamp(s.z + s.vz * contactTime, -8, -1.1) : -5.5;
    const ax = tx - game.opponent.x,
      az = tz - game.opponent.z;
    const distance = Math.hypot(ax, az);
    // Slow recovery leaves space to attack; the guest cannot cover every corner.
    const step = input2
      ? 0
      : Math.min(distance, dt * (attacking ? 3.2 : recovering ? 1.3 : 0));
    if (distance > 0) {
      game.opponent.x += (ax / distance) * step;
      game.opponent.z += (az / distance) * step;
    }
    if (
      attacking &&
      s.z < -0.3 &&
      s.vy < 0 &&
      s.y < 2.8 &&
      s.y > 0.6 &&
      Math.hypot(s.x - game.opponent.x, s.z - game.opponent.z) < 1.05
    ) {
      const aim =
        game.player.x > 0.5
          ? -1
          : game.player.x < -0.5
            ? 1
            : game.rally % 2
              ? 1
              : -1;
      launch(game, "opponent", aim, game.rally % 4 === 0 ? "drop" : "clear");
    }
    const oldX = s.x,
      oldZ = s.z,
      oldY = s.y,
      oldVy = s.vy;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.y += s.vy * dt - 0.5 * BADMINTON.gravity * dt * dt;
    s.vy -= BADMINTON.gravity * dt;
    if (oldZ * s.z < 0) {
      const netY = oldY + (s.y - oldY) * Math.abs(oldZ / (s.z - oldZ));
      if (netY <= BADMINTON.net) {
        s.z = 0;
        point(game, other(game.lastHit), "Net", "net");
        continue;
      }
    }
    if (s.y <= BADMINTON.floor) {
      // Contact at the exact instant inside this substep, not its end, so a
      // line call matches the predicted landing to the millimetre.
      const g = BADMINTON.gravity;
      const into = Math.min(
        dt,
        (oldVy +
          Math.sqrt(Math.max(0, oldVy * oldVy + 2 * g * (oldY - BADMINTON.floor)))) /
          g,
      );
      s.x = oldX + s.vx * into;
      s.z = oldZ + s.vz * into;
      s.y = BADMINTON.floor;
      const inBounds = inCourt(s.x, s.z);
      const correctHalf = game.lastHit === "player" ? s.z < 0 : s.z > 0;
      point(
        game,
        inBounds && correctHalf ? game.lastHit : other(game.lastHit),
        inBounds ? (correctHalf ? "In!" : "Short") : "Out!",
        inBounds ? (correctHalf ? "in" : "short") : "out",
      );
    }
    // A recovered position/timing must not retain the previous missed-swing hint.
    if (canReturnBadminton(game) || (input2 && canReturnBadminton(game, "opponent"))) game.message = "";
  }
}
