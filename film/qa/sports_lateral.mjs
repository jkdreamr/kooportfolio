// Lateral (screen-x) velocity of the camera each sports shot actually flew, from the "[film] cam" lines of its render log.
// Reports sign changes of that velocity (deadband 0.05 m/s or 2% of peak) plus the same for screen-y.
// usage: node film/qa/sports_lateral.mjs <fps> <id>=<render log> ...
import { readFileSync } from "node:fs";
const [fps, ...logs] = process.argv.slice(2);
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const flips = (v) => { const pk = Math.max(...v.map(Math.abs)), s = v.filter((x) => Math.abs(x) > Math.max(0.05, 0.02 * pk)).map(Math.sign); let n = 0; for (let i = 1; i < s.length; i++) if (s[i] !== s[i - 1]) n++; return n; };
for (const arg of logs) {
  const [id, file] = arg.split("=");
  const cams = readFileSync(file, "utf8").split("\n").filter((l) => l.startsWith("[film] cam ")).map((l) => JSON.parse(l.slice(11)));
  const f = norm(sub(cams[0][1], cams[0][0])), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const vx = [], vy = [], vz = [];
  for (let i = 1; i < cams.length; i++) { const d = sub(cams[i][0], cams[i - 1][0]).map((x) => x * fps); vx.push(dot(d, r)); vy.push(dot(d, u)); vz.push(dot(d, f)); }
  const rng = (v) => Math.min(...v).toFixed(2) + ".." + Math.max(...v).toFixed(2);
  console.log(id, cams.length, "frames | lateral v m/s", rng(vx), "sign changes", flips(vx), "| vertical v", rng(vy), "sign changes", flips(vy), "| forward v", rng(vz), "sign changes", flips(vz));
  if (process.env.V) console.log("  vx", vx.map((x) => x.toFixed(1)).join(" "), "\n  vy", vy.map((x) => x.toFixed(1)).join(" "));
}
