// Assembles the sports run (bars 19 to 25, then x2) from long takes: devices 2 (object lock) and 15 (cut on the
// bounce) from film/research/launch-films/REPORT.md. Speed comes from skipped time: each fragment is a frame range of
// a take whose camera flies one straight path, so the cut list below is the whole edit. Frame numbers are 30 fps
// preview frames (double them, and the lengths, for the 60 fps master). A beat is 14 frames at 30 fps.
//
//   node film/shots/sports_cut.mjs <takes dir> <out dir>     copies frames in order; prints the ranges
import { copyFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";

const H = 7; // half a beat
// [timeline shot, take, first frame, frame count, what the fragment is]
export const CUT = [
  ["s3", "s3", 0, 56, "rowing: constant track"],
  ["s4", "s4", 0, 28, "basketball: push to the rim"],
  ...[0, 0, 0, 0].map((f, i) => ["s4", "s4hits", f, H, "bounce " + (i + 1)]),
  ["s5", "s5", 0, 56, "skate: chase"],
  ["s6", "s6", 0, 28, "badminton: slide across the net"],
  ...[0, 0, 0, 0].map((f, i) => ["s6", "s6hits", f, H, "racket hit " + (i + 1)]),
  ["s7", "s7", 0, 56, "golf: drive and ball ride"],
  ["s8", "s8", 0, 42, "gym: crossing"],
  ["s8", "s3lock", 0, H, "lock: oar blade"],
  ["s8", "s4lock", 0, H, "lock: basketball"],
  ["s9", "s5lock", 0, H, "lock: skateboard deck"],
  ["s9", "s6lock", 0, H, "lock: shuttle"],
  ["s9", "s7lock", 0, H, "lock: golf ball"],
  ["s9", "s9lock", 0, H, "lock: football"],
  ["s9", "s9", 0, 28, "football leaves the lock, fills the lens"],
  ["x2", "x2", 0, 28, "street run"],
];

if (process.argv[2]) {
  const [, , takes, out] = process.argv;
  rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  let n = 0;
  for (const [shot, take, f0, len, what] of CUT) {
    console.log(`${shot}  out ${n}-${n + len - 1}  ${take} ${f0}-${f0 + len - 1}  ${what}`);
    for (let i = 0; i < len; i++) {
      const src = join(takes, take, `f${String(f0 + i).padStart(6, "0")}.png`);
      if (!existsSync(src)) throw new Error("missing " + src);
      copyFileSync(src, join(out, `f${String(n++).padStart(6, "0")}.png`));
    }
  }
  console.log("frames", n);
}
