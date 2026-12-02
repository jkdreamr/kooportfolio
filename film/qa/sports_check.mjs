// Runs the steady-rule check() on the camera each sports shot actually flew. Those cameras follow live game objects,
// so the table only exists once a shot has rendered: the shots log "[film] cam [[pos],[target]]" per frame.
// usage: node film/qa/sports_check.mjs <fps> <id>=<render log> ...
import { readFileSync } from "node:fs";
import { check, lint } from "../harness/steady.mjs";
const [fps, ...logs] = process.argv.slice(2);
let bad = 0;
for (const arg of logs) {
  const [id, file] = arg.split("=");
  const table = readFileSync(file, "utf8").split("\n").filter((l) => l.startsWith("[film] cam ")).map((l) => { const [pos, target] = JSON.parse(l.slice(11)); return { pos, target, roll: 0 }; });
  try { console.log(id, table.length, "frames", JSON.stringify(check(table, +fps, {}, id)), "PASS"); }
  catch (e) { bad++; console.log(id, table.length, "frames", JSON.stringify(lint(table, +fps)), "FAIL", e.message); }
}
process.exit(bad ? 1 : 0);
