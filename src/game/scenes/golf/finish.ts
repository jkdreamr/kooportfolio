/**
 * A round's end (PLAN_GOLF §6): bests, counters, the Daily report and the
 * result card with medal progress. Runs once per finished round.
 */
import { useGame } from "../../core/store";
import { reportRun } from "../../core/daily";
import { medalFor, nextMedal, tierName } from "../../core/medals";
import { courseOf } from "../../core/golf/courses";
import { parOf, totalOf, type Round } from "../../core/golf/round";
import { toParText } from "../../core/golf/rules";
import { useGolf } from "./store";
import { sound } from "../../core/sound";
import { juice } from "../juice/Juice";

const done = new WeakSet<Round>();
const YD = 0.9144;

/** Bests a round sets; returned for the card and tests. */
export function roundBests(r: Round) {
  const c = courseOf(r.course);
  const p = r.players[0];
  const total = totalOf(p);
  const par = parOf(r);
  const out: { key: string; value: number; rule: "min" | "max" }[] = [];
  const v = r.course;
  if (r.mode !== "practice") {
    if (r.mode === "full") out.push({ key: `golf.${v}.round`, value: total, rule: "min" });
    if (r.mode === "quick") out.push({ key: `golf.${v}.quick`, value: total, rule: "min" });
    if (r.mode === "daily") out.push({ key: `golf.${v}.daily`, value: total - par, rule: "min" });
    r.holes.forEach((h, i) => {
      const s = p.card[i];
      if (s !== null) out.push({ key: `golf.${v}.h${h + 1}`, value: s, rule: "min" });
    });
    // Longest drive finishing on the fairway (course units), longest holed putt (cm).
    let drive = 0,
      putt = 0,
      birdies = 0;
    for (const s of r.log) {
      if (s.player !== 0) continue;
      if (s.input.club === "D" && s.outcome === "rest" && s.surface === "fairway") drive = Math.max(drive, c.tuning.units === "yd" ? s.total / YD : s.total);
      if (s.input.club === "P" && s.holed && !s.tapIn) putt = Math.max(putt, Math.hypot(s.from.x - s.rest.x, s.from.z - s.rest.z) * 100);
    }
    r.holes.forEach((h, i) => {
      const s = p.card[i];
      if (s !== null && s < c.holes[h].par) birdies++;
    });
    if (drive) out.push({ key: `golf.${v}.drive`, value: Math.round(drive), rule: "max" });
    if (putt) out.push({ key: `golf.${v}.putt`, value: Math.round(putt), rule: "max" });
    if (birdies) out.push({ key: `golf.${v}.birdies`, value: birdies, rule: "max" });
  }
  return { total, par, out };
}

export function finishRound() {
  const r = useGolf.getState().round;
  if (!r || r.phase !== "done" || done.has(r)) return;
  done.add(r);
  const game = useGame.getState();
  const c = courseOf(r.course);
  const p = r.players[0];
  const { total, par, out } = roundBests(r);
  let best = false;
  for (const b of out) {
    const res = game.recordBest(b.key, b.value, b.rule);
    if (res.improved && (b.key.endsWith(".round") || b.key.endsWith(".quick"))) best = true;
  }
  let aces = 0,
    eagles = 0;
  r.holes.forEach((h, i) => {
    const s = p.card[i];
    if (s === 1) aces++;
    else if (s !== null && s <= c.holes[h].par - 2) eagles++;
  });
  if (r.mode !== "practice") {
    game.countBest("golf.rounds");
    for (let i = 0; i < aces; i++) game.countBest("golf.aces");
    for (let i = 0; i < eagles; i++) game.countBest("golf.eagles");
  }
  game.remember("golf.tutorial");
  const after = useGame.getState().save.bests;
  const record = after?.[`golf.${r.course}.${r.mode === "quick" ? "quick" : "round"}`];
  const tier = medalFor("golf", after, r.course);
  const nextUp = nextMedal("golf", after, r.course);
  const toPar = total - par;
  const title = r.mode === "practice" ? `${c.holes[r.holes[0]].name}` : `${c.name}: ${toParText(toPar)}`;
  const detail = [
    `${total} strokes, par ${par}`,
    r.mode === "full" && record !== undefined ? `Course record ${record}` : r.mode === "quick" && record !== undefined ? `Best quick three ${record}` : "",
    r.mode === "full" && tier ? `Medal: ${tierName("golf", tier)}` : "",
    r.mode === "full" && nextUp ? `Next: ${nextUp.name}, ${nextUp.need.toLowerCase()}` : "",
    r.mode === "practice" ? "Practice: no records" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  reportRun("golf", { mode: r.mode, score: total, daily: r.mode === "daily", won: total <= par, stats: { course: r.course, toPar, birdies: out.find((b) => b.key.endsWith(".birdies"))?.value ?? 0 } });
  useGame.setState({ result: { game: "golf", title, detail, score: total, unit: "strokes", best, record } });
  sound(toPar <= 0 ? "win" : "score");
  if (best || toPar < 0) juice.confetti(24);
}
