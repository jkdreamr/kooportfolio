// Dumps the camera tables _v5.py places screen pictures with: node film/shots/_tables.mjs
import { writeFileSync } from "node:fs";
import * as t1 from "./t1.mjs"; import * as c2 from "./c2.mjs"; import * as b3 from "./b3.mjs";
const pic = (s) => ({ c: s.c, w: s.w - 0.1, h: s.h - 0.1 });
writeFileSync(new URL("../out/v5tables.json", import.meta.url), JSON.stringify({ t1: t1.TABLE, c2: c2.TABLE, c2_screen: pic(c2.SCREEN), c2_screen2: pic(c2.SCREEN2), b3: b3.TABLE, b3_screen: b3.SCREEN }));
