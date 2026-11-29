/** Golf sounds (PLAN_GOLF §6): the shared synthesised palette, shaped per
 * club and surface. No samples, no new sound names; respects mute. */
import { sound } from "../../core/sound";
import type { ClubId, CourseId, ShotEvent } from "../../core/golf/types";

/** The strike, by club: driver crack, iron click, wedge thump, putter tock. */
export function strikeSound(club: ClubId, pure: boolean) {
  if (club === "P") return sound("tap", { gain: 0.32 });
  if (club === "D" || club === "3W" || club === "H") {
    sound("whoosh", { gain: 0.35 });
    sound("kick", { gain: pure ? 0.95 : 0.7, delay: 0.05 });
  } else if (club === "SW" || club === "LW" || club === "GW" || club === "PW") {
    sound("swish", { gain: 0.3 });
    sound("kick", { gain: 0.5, delay: 0.04 });
  } else {
    sound("swish", { gain: 0.35 });
    sound("tap", { gain: pure ? 0.85 : 0.6, delay: 0.04 });
  }
}

/** One shot event as playback passes it. */
export function golfSound(e: ShotEvent, _course: CourseId) {
  switch (e.kind) {
    case "land":
    case "bounce":
      if (e.surface === "bunker") sound("rustle", { gain: 0.45 });
      else if (e.surface === "path" || e.surface === "rock") sound("stone", { gain: 0.5 });
      else sound("land", { gain: e.kind === "land" ? 0.35 : 0.18 });
      return;
    case "splash":
      return sound("splash", { gain: 0.7 });
    case "tree":
      return sound("rustle", { gain: 0.7 });
    case "trunk":
    case "wall":
      return sound("stone", { gain: 0.6 });
    case "stick":
      return sound("rim", { gain: 0.5 });
    case "lip":
      return sound("rim", { gain: 0.45 });
    case "cup":
      sound("rim", { gain: 0.6 });
      return sound("chime", { gain: 0.5, delay: 0.15 });
  }
}
