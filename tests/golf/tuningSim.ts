/** Plays seeded rounds with the bots and tabulates them (tests and the
 * tuning printout share this). */
import { botShot, type Policy } from "../../src/game/core/golf/bot";
import { courseOf } from "../../src/game/core/golf/courses";
import { newRound, reduce, type Round } from "../../src/game/core/golf/round";
import { mulberry32 } from "../../src/game/core/golf/wind";
import type { CourseId } from "../../src/game/core/golf/types";

export type HoleStats = { scores: number[]; fairways: number; fairwayChances: number; gir: number; putts: number; threePutts: number; penalties: number; maxed: number; aces: number };

export function playRound(course: CourseId, policy: Policy, seed: number, holes?: number[]): { round: Round; stats: HoleStats[] } {
  const c = courseOf(course);
  const list = holes ?? c.holes.map((_, i) => i);
  let r = newRound({ course, mode: "full", seed, holes: list, pins: list.map((_, i) => ((seed + i) % 3) as 0 | 1 | 2) });
  const rng = mulberry32(seed * 7919 + 1);
  const stats: HoleStats[] = list.map(() => ({ scores: [], fairways: 0, fairwayChances: 0, gir: 0, putts: 0, threePutts: 0, penalties: 0, maxed: 0, aces: 0 }));
  let guard = 0;
  while (r.phase !== "done" && guard++ < 400) {
    if (r.phase === "intro") r = reduce(r, { type: "skipIntro" });
    else if (r.phase === "address") r = reduce(r, { type: "shot", input: botShot(r, policy, rng) });
    else if (r.phase === "flight") r = reduce(r, { type: "settled" });
    else r = reduce(r, { type: "next" });
  }
  const p = r.players[0];
  list.forEach((h, i) => {
    const hole = c.holes[h];
    const shots = r.log.filter((s) => s.hole === i);
    const st = stats[i];
    st.scores.push(p.card[i] ?? 99);
    if (hole.par > 3) {
      st.fairwayChances++;
      if (shots[0] && shots[0].outcome === "rest" && shots[0].surface === "fairway") st.fairways++;
    }
    // Green in regulation: on the green (or holed) within par − 2 strokes.
    let strokes = 0;
    let gir = false;
    for (const s of shots) {
      strokes += 1 + s.penalty;
      if ((s.holed || s.surface === "green") && s.outcome !== "water" && strokes <= hole.par - 2) gir = true;
    }
    if (gir) st.gir++;
    st.putts += p.putts[i];
    if (p.putts[i] >= 3) st.threePutts++;
    st.penalties += shots.reduce((sum, s) => sum + s.penalty, 0);
    if ((p.card[i] ?? 0) >= hole.par * 2) st.maxed++;
    if (p.card[i] === 1) st.aces++;
  });
  return { round: r, stats };
}

export function tabulate(course: CourseId, policy: Policy, rounds: number, holes?: number[], seed0 = 1) {
  const c = courseOf(course);
  const list = holes ?? c.holes.map((_, i) => i);
  const all: HoleStats[] = list.map(() => ({ scores: [], fairways: 0, fairwayChances: 0, gir: 0, putts: 0, threePutts: 0, penalties: 0, maxed: 0, aces: 0 }));
  const totals: number[] = [];
  for (let k = 0; k < rounds; k++) {
    const { stats } = playRound(course, policy, seed0 + k * 101, list);
    let total = 0;
    stats.forEach((s, i) => {
      const a = all[i];
      a.scores.push(...s.scores);
      a.fairways += s.fairways;
      a.fairwayChances += s.fairwayChances;
      a.gir += s.gir;
      a.putts += s.putts;
      a.threePutts += s.threePutts;
      a.penalties += s.penalties;
      a.maxed += s.maxed;
      a.aces += s.aces;
      total += s.scores[0];
    });
    totals.push(total);
  }
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const par = list.reduce((s, h) => s + c.holes[h].par, 0);
  return {
    course,
    policy,
    rounds,
    par,
    total: avg(totals),
    best10: [...totals].sort((a, b) => a - b).slice(0, Math.max(1, Math.round(rounds / 10))),
    totals,
    holes: all.map((a, i) => {
      const hole = c.holes[list[i]];
      const n = a.scores.length;
      const dist: Record<string, number> = {};
      for (const s of a.scores) {
        const d = s - hole.par;
        const key = d <= -2 ? "≤-2" : d >= 3 ? "≥+3" : d > 0 ? `+${d}` : `${d}`;
        dist[key] = (dist[key] ?? 0) + 1;
      }
      return {
        name: hole.name,
        par: hole.par,
        avg: avg(a.scores),
        fairways: a.fairwayChances ? a.fairways / a.fairwayChances : NaN,
        gir: a.gir / n,
        putts: a.putts / n,
        threePutts: a.threePutts / n,
        penalties: a.penalties / n,
        maxed: a.maxed / n,
        aces: a.aces / n,
        dist,
      };
    }),
  };
}

export function printTable(t: ReturnType<typeof tabulate>) {
  const lines = [`${t.course} · ${t.policy} · ${t.rounds} rounds · par ${t.par} · average ${t.total.toFixed(2)} (${(t.total - t.par >= 0 ? "+" : "") + (t.total - t.par).toFixed(2)}) · best 10% ${(t.best10.reduce((a, b) => a + b, 0) / t.best10.length).toFixed(1)}`];
  lines.push("hole               par   avg   FIR   GIR  putts  3putt  pen   max   aces  scores");
  for (const h of t.holes)
    lines.push(
      `${h.name.padEnd(18)} ${String(h.par).padStart(2)} ${h.avg.toFixed(2).padStart(5)} ${isNaN(h.fairways) ? "  -  " : (h.fairways * 100).toFixed(0).padStart(4) + "%"} ${(h.gir * 100).toFixed(0).padStart(4)}% ${h.putts.toFixed(2).padStart(5)} ${(h.threePutts * 100).toFixed(0).padStart(5)}% ${h.penalties.toFixed(2).padStart(5)} ${(h.maxed * 100).toFixed(1).padStart(5)}% ${(h.aces * 100).toFixed(2).padStart(5)}%  ${Object.entries(h.dist).sort().map(([k, v]) => `${k}:${v}`).join(" ")}`,
    );
  return lines.join("\n");
}
