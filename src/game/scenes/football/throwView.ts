/**
 * Who sees the throw aids (PLAN_FB_THROW §2.3, §5). Versus draws none of
 * them: an arc, marker or tint would tell the human safety where the ball
 * is going. Coverage tint fades out over the season (reading coverage is
 * the late-season skill).
 */
import type { GameState } from "../../core/football";

type Mode = GameState["mode"];
export const showsAim = (mode: Mode) => mode !== "versus";
export const showsLeadHint = (mode: Mode, keys: boolean) => keys && mode !== "versus";
/** Tint receiver badges by openness: all four (tutorial, rivals 0–1), the selected one (2–3), none (4–5). */
export const tintFor = (mode: Mode, rival: number, selected: boolean) => mode !== "versus" && (mode === "tutorial" || rival <= 1 || (rival <= 3 && selected));
