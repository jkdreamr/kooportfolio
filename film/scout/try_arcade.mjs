// One-off trial (not used by any shot): s2 carried as one arc into the Quad's west arcade (x 12.0, z 39..58) toward
// Memorial Church. From the s1 line the camera is heading north-east; the arcade runs south, so the arc is a U-turn.
// Prints lint() for the 112-frame table at the film's 9 m/s and at the widest radius the Oval's lamps allow.
import { steady, lint } from "../harness/steady.mjs";
for (const [label, way] of [
  ["from the roof line, U-turn right into the east arcade (x 27.85)", [[14.5, 5.2, 42.6], [18.3, 4.1, 37.5], [23, 2.6, 32], [27, 1.6, 31], [28.6, 1.4, 34], [27.85, 1.3, 39.5], [27.85, 1.3, 52]]],
  ["v6 alley exit, U-turn right into the west arcade (x 12.0)", [[8.5, 1.3, 47], [8.6, 1.3, 42], [9.6, 1.3, 38.6], [11.4, 1.3, 37.6], [12.0, 1.3, 39.5], [12.0, 1.3, 55]]],
]) {
  const len = way.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - way[i][k])), 0);
  console.log(label, "| length m", len.toFixed(1), "| frames at 9 m/s", Math.round(len / 0.15), "|", JSON.stringify(lint(steady(way, { frames: Math.round(len / 0.15), fov: 70, smooth: 0.38, handles: 0 }), 60)));
}
