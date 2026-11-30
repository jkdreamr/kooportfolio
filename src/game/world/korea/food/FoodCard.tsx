import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { create } from "zustand";
import { carriedIn } from "../../../core/carry";
import { useGame } from "../../../core/store";
import { cue } from "../../../core/audio/cues";
import { is } from "../../../core/keymap";
import { showToast } from "../../../ui/toasts";
import { Icon } from "../../../ui/Icon";
import { KeyHint } from "../../../ui/KeyHint";
import { useActivities } from "../../RegionalActivities";
import { exposeQa } from "../../../../stage/qa";
import { ART_H, ART_W, paintFood } from "./foodArt";
import { BOARD_COLORS } from "./foodSigns";
import { FOODIE_GOAL, FOODS, STALL_NAMES, foodIndex, foodsAt, tastedCount, won, type Food, type FoodId } from "./foods";
import type { FoodStallId } from "./stalls";

const TASTED_KEY = "korea-foodie-v1";
function loadTasted() {
  try {
    return Number(localStorage.getItem(TASTED_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** The open card (stall and dish) and which dishes this visitor has tasted (bits by menu index). */
export const useFoodCard = create<{ open: { stall: FoodStallId; food: FoodId } | null; tasted: number }>(() => ({
  open: null,
  tasted: loadTasted(),
}));
exposeQa({ foodCard: useFoodCard });

export const openFood = (stall: FoodStallId, food: FoodId) => {
  if (!useFoodCard.getState().open) cue("ui-open");
  useFoodCard.setState({ open: { stall, food } });
};
const close = () => {
  cue("ui-close");
  useFoodCard.setState({ open: null });
};

/** Counts a tasting; inks the Street Foodie stamp at FOODIE_GOAL. */
export function taste(index: number) {
  const food = FOODS[index];
  if (!food) return;
  const before = useFoodCard.getState().tasted,
    tasted = before | (1 << index);
  useFoodCard.setState({ tasted });
  try {
    localStorage.setItem(TASTED_KEY, String(tasted));
  } catch {
    // Private mode: the tally lasts this visit.
  }
  const n = tastedCount(tasted);
  const tally = n < FOODIE_GOAL ? ` · Street Foodie ${n}/${FOODIE_GOAL}` : before === tasted ? "" : ` · ${n} foods tasted`;
  showToast(`${food.en}: delicious!${tally}`);
  if (n >= FOODIE_GOAL) useGame.getState().earnStamp("korea.foodie");
}

type Hands = { label: string; ok: boolean; note?: string };
function hands(food: Food): Hands {
  const held = carriedIn("korea", useActivities.getState().play);
  const mine = food.id === "ramyeon" ? held?.kind === "ramen" : held?.kind === "snack" && held.parcel === foodIndex(food.id);
  if (mine) return { label: "In your hands", ok: false, note: "Eat it with K (or the Eat button), then come back for more." };
  if (held) return { label: "Hands full", ok: false, note: "Eat or drop what you are holding first (K eats, U drops)." };
  return { label: `Buy · ${won(food.won)}`, ok: true };
}

/** Into your hands: the ramen is the quest's bowl, everything else a snack. */
export function buy(food: Food) {
  if (!hands(food).ok) return false;
  const store = useActivities.getState();
  if (food.id === "ramyeon") store.act("ramen");
  else {
    useActivities.setState({ play: { ...store.play, snack: foodIndex(food.id) } });
    cue("ui-select");
  }
  showToast(`${food.en} in hand · eat it with K`);
  return true;
}

const step = (menu: readonly Food[], id: FoodId, d: number) => menu[(menu.findIndex((f) => f.id === id) + d + menu.length) % menu.length];

/**
 * The food card: the dish drawn on a canvas, its names, what it is, how it
 * tastes and when people eat it, the price and Buy; the stall's other
 * dishes as chips below. Rendered into the HUD layer by FoodMarket; the
 * `data-interior-game-open` scrim locks walking while it is open.
 */
export function FoodCard() {
  const open = useFoodCard((s) => s.open);
  const tasted = useFoodCard((s) => s.tasted);
  useActivities((s) => s.play);
  const art = useRef<HTMLCanvasElement>(null),
    buyRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const food = open ? FOODS.find((f) => f.id === open.food) : undefined;
  const menu = open ? foodsAt(open.stall) : [];
  useLayoutEffect(() => {
    if (food && art.current) paintFood(art.current, food.id);
  }, [food]);
  useEffect(() => {
    const old = document.activeElement as HTMLElement | null;
    buyRef.current?.focus({ preventScroll: true });
    return () => old?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const o = useFoodCard.getState().open;
      if (!o) return;
      const list = foodsAt(o.stall);
      let handled = true;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft" || is("lookLeft", e.key)) useFoodCard.setState({ open: { ...o, food: step(list, o.food, -1).id } });
      else if (e.key === "ArrowRight" || is("lookRight", e.key)) useFoodCard.setState({ open: { ...o, food: step(list, o.food, 1).id } });
      else if (is("interact", e.key) && !e.repeat) {
        const f = FOODS.find((x) => x.id === o.food);
        if (f && buy(f)) close();
        else cue("ui-error");
      } else handled = e.key === "Tab" || e.key === "Enter" || e.key === " " ? false : !/^F\d+$/.test(e.key);
      if (!handled) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  if (!open || !food) return null;
  const h = hands(food);
  const stall = STALL_NAMES[open.stall],
    [tint] = BOARD_COLORS[open.stall];
  const n = tastedCount(tasted),
    tried = (tasted >> foodIndex(food.id)) & 1;
  return (
    <div
      className="modal-scrim"
      data-interior-game-open="true"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="game-modal food-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ maxWidth: 500, padding: "18px 18px 16px" }}
      >
        <button className="close-button" aria-label="Close" onClick={close} style={{ zIndex: 1 }}>
          <Icon name="close" />
        </button>
        <span className="eyebrow" style={{ display: "block", marginBottom: 10 }}>
          {stall.ko} · {stall.en}
        </span>
        <canvas
          ref={art}
          width={ART_W}
          height={ART_H}
          role="img"
          aria-label={`Drawing of ${food.en}`}
          style={{ display: "block", width: "100%", aspectRatio: `${ART_W} / ${ART_H}`, borderRadius: 14 }}
        />
        <h2 id={titleId} style={{ margin: "14px 0 2px", fontSize: 32, display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <span lang="ko">{food.ko}</span>
          <small style={{ fontSize: 16, opacity: 0.7, letterSpacing: 0 }}>{food.roman}</small>
        </h2>
        <b style={{ display: "block", fontSize: 15, marginBottom: 8 }}>{food.en}</b>
        <p style={{ margin: "0 0 6px", lineHeight: 1.55 }}>{food.about}</p>
        <p style={{ margin: "0 0 12px", lineHeight: 1.55 }}>{food.when}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            ref={buyRef}
            type="button"
            className="primary-button"
            disabled={!h.ok}
            // The deeper green: #faf6df on it is 5.3:1 (the default is 4.2).
            style={{ margin: 0, opacity: h.ok ? 1 : 0.6, background: "#566d44", color: "#faf6df" }}
            onClick={() => {
              if (buy(food)) close();
            }}
          >
            {h.label}
            {h.ok && <KeyHint action="interact" />}
          </button>
          <span style={{ fontSize: 13, opacity: 0.75 }}>
            {tried ? "Tasted ✓ · " : ""}
            Street Foodie {Math.min(n, FOODIE_GOAL)}/{FOODIE_GOAL}
          </span>
        </div>
        {h.note && <p style={{ margin: "8px 0 0", fontSize: 13 }}>{h.note}</p>}
        <div role="group" aria-label="Menu" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 14 }}>
          {menu.map((f) => (
            <button
              key={f.id}
              type="button"
              className="quiet-button"
              aria-pressed={f.id === food.id}
              onClick={() => {
                cue("ui-select");
                useFoodCard.setState({ open: { ...open, food: f.id } });
              }}
              style={{
                margin: 0,
                width: "auto",
                minHeight: 0,
                padding: "6px 10px",
                borderRadius: 999,
                fontSize: 13,
                border: `1.5px solid ${f.id === food.id ? tint : "transparent"}`,
              }}
            >
              <span lang="ko">{f.ko}</span> {f.en}
              {(tasted >> foodIndex(f.id)) & 1 ? " ✓" : ""}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
