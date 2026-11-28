/** Core events → existing sounds and the shared juice kit (no new sound names). */
import { sound } from "../../core/sound";
import { juice } from "../juice/Juice";
import {
  EV_BROKEN,
  EV_CATCH,
  EV_FIRST_DOWN,
  EV_INCOMPLETE,
  EV_JUKE,
  EV_PERFECT,
  EV_PICK,
  EV_QUARTER,
  EV_RIVAL_SCORE,
  EV_SACK,
  EV_SNAP,
  EV_TACKLE,
  EV_TD,
  EV_THROW,
  EV_TIP,
  EV_TURNOVER,
} from "../../core/football";

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plays one event. Returns a shake strength in px (0 = none) for the view. */
export function playEvent(ev: number): number {
  switch (ev) {
    case EV_SNAP:
      sound("whistle", { gain: 0.35 });
      return 0;
    case EV_QUARTER:
      sound("whistle", { gain: 0.5 });
      return 0;
    case EV_THROW:
      sound("swish");
      return 0;
    case EV_PERFECT:
      sound("perfect", { gain: 0.6 });
      return 0;
    case EV_CATCH:
      sound("tap", { gain: 0.8 });
      if (!reducedMotion()) juice.hitStop(80);
      return 0;
    case EV_INCOMPLETE:
    case EV_TIP:
      sound("miss", { gain: 0.6 });
      return 0;
    case EV_PICK:
      sound("groan");
      juice.banner("Intercepted", "miss");
      return 0;
    case EV_TACKLE:
      sound("kick", { gain: 0.45 });
      return 1;
    case EV_BROKEN:
    case EV_JUKE:
      sound("whoosh", { gain: 0.5 });
      return 0;
    case EV_TD:
      sound("cheer");
      juice.banner("Touchdown!", "great");
      juice.confetti(24);
      juice.haptic("score");
      if (!reducedMotion()) juice.slowMo(0.35, 600);
      return 0;
    case EV_SACK:
      sound("groan", { gain: 0.6 });
      return 1;
    case EV_FIRST_DOWN:
      sound("ui-confirm", { gain: 0.5 });
      return 0;
    case EV_TURNOVER:
      sound("ui-error", { gain: 0.6 });
      return 0;
    case EV_RIVAL_SCORE:
      sound("groan", { gain: 0.5 });
      return 0;
  }
  return 0;
}
