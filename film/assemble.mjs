// Picture assembly: trims every shot to its exact timeline length and joins them with hard cuts.
//   node film/assemble.mjs <dir with <shot id>.mp4> <out.mp4> [--w 3840 --h 2160 --fps 60 --crf 14]
// Missing shots become black with the shot id burned in, so an animatic can be cut before all shots exist.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { shots, total } from "./timeline.mjs";

const [dir, out, ...rest] = process.argv.slice(2);
const opt = { w: 3840, h: 2160, fps: 60, crf: 14 };
for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = Number(rest[i + 1]);
const k = opt.fps / 60;
const args = ["-y", "-loglevel", "error"], parts = [];
let expect = 0;
shots.forEach((s, i) => {
  const n = Math.round(s.out * k) - Math.round(s.in * k), file = path.join(dir, `${s.id}.mp4`);
  expect += n;
  const fit = `scale=${opt.w}:${opt.h}:flags=lanczos,setsar=1,fps=${opt.fps},trim=end_frame=${n},setpts=PTS-STARTPTS`;
  if (fs.existsSync(file)) {
    args.push("-i", file);
    parts.push(`[${i}:v]${fit}[v${i}]`);
  } else {
    console.warn("missing", s.id);
    args.push("-f", "lavfi", "-i", `color=c=black:s=${opt.w}x${opt.h}:r=${opt.fps}`);
    parts.push(`[${i}:v]drawtext=text='${s.id}':fontcolor=white:fontsize=${opt.h / 8}:x=(w-tw)/2:y=(h-th)/2,${fit}[v${i}]`);
  }
});
parts.push(shots.map((_, i) => `[v${i}]`).join("") + `concat=n=${shots.length}:v=1:a=0[v]`);
args.push("-filter_complex", parts.join(";"), "-map", "[v]", "-c:v", "libx264", "-crf", String(opt.crf), "-preset", "medium",
  "-pix_fmt", "yuv420p", "-r", String(opt.fps), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", out);
execFileSync("ffmpeg", args, { stdio: "inherit" });
const got = Number(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", out]).toString());
console.log({ expect, got, timeline: Math.round(total.frames * k) });
if (got !== expect) process.exit(1);
