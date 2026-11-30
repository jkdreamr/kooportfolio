/** Reading and writing the look preferences (lazy users only: the walk rig
 * and the settings panel). Pure parse; storage is injected or local. */
import { LOOK_KEY, defaultLookPrefs, lookPrefs, type LookPrefs } from "./lookPrefs";

/** 0.4–2.0 in steps of 0.1. */
export const snapSensitivity = (v: unknown, fallback = 1) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(2, Math.max(0.4, Math.round(v * 10) / 10))
    : fallback;

export function parseLookPrefs(raw: string | null): LookPrefs {
  const base = defaultLookPrefs();
  let d: unknown;
  try {
    d = raw ? JSON.parse(raw) : null;
  } catch {
    return base;
  }
  if (!d || typeof d !== "object") return base;
  const o = d as Record<string, unknown>;
  return {
    mode: o.mode === "follow" || o.mode === "lock" || o.mode === "auto" ? o.mode : o.mode === "drag" ? "auto" : base.mode,
    sensitivity: snapSensitivity(o.sensitivity),
    invert: typeof o.invert === "boolean" ? o.invert : base.invert,
    behind: typeof o.behind === "boolean" ? o.behind : base.behind,
  };
}

export function loadLookPrefs(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage) {
  try {
    Object.assign(lookPrefs, parseLookPrefs(storage?.getItem(LOOK_KEY) ?? null));
  } catch {
    /* Storage blocked: defaults. */
  }
  return lookPrefs;
}

export function setLookPrefs(
  next: Partial<LookPrefs>,
  storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage,
) {
  Object.assign(lookPrefs, parseLookPrefs(JSON.stringify({ ...lookPrefs, ...next })));
  try {
    storage?.setItem(LOOK_KEY, JSON.stringify(lookPrefs));
  } catch {
    /* Storage blocked: the choice lasts this session. */
  }
  return lookPrefs;
}
