/**
 * The Banpo-style rainbow fountain show on the Han bridge. It runs on its
 * own every evening (SHOW_SECONDS out of every SHOW_EVERY), and a visitor
 * on the bridge can start one at any hour. Pure timing; the bridge's jets
 * read `showTarget` each frame (world/HanRiverBridge.tsx).
 */
export const SHOW_SECONDS = 40;
export const SHOW_EVERY = 120;
/** Night factor (core/daylight) from which the evening shows run. */
export const SHOW_DUSK = 0.3;

export const fountainShow = { until: -Infinity };

/** 1 while a show should be running, else 0. */
export function showTarget(now: number, night: number) {
  if (now < fountainShow.until) return 1;
  return night >= SHOW_DUSK && now % SHOW_EVERY < SHOW_SECONDS ? 1 : 0;
}

