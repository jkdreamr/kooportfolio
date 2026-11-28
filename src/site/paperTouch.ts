/**
 * The page is paper, and paper answers a hand. Small, quiet responses on
 * every portfolio page that teach "this surface responds" and point, a
 * little, at the "o":
 *  - the pointer rests on the sheet as a faint soft pressure;
 *  - a press anywhere dimples it for a moment (touch too);
 *  - a press on bare paper also leaves a short crease that runs toward the
 *    "o" and fades; on the third, the letter stirs.
 * One element, moved with a transform and faded with opacity (style.css,
 * `.paper-press`). Its own chunk with the "o"'s tap mark, fetched on the
 * visitor's first input. Reduced motion: the global rule makes the fades
 * instant, and the letter does not stir.
 */
import { PaperMark } from "../stage/peephole/mark";
import { peephole } from "../stage/peephole/controller";

/** Bare-paper presses before the letter stirs. */
const BECKON_AT = 3;

/** `first` is the input that fetched this chunk: a press is answered late
 * rather than not at all. */
export function startPaperTouch(root: HTMLElement, first?: Event) {
  peephole.mountMark(PaperMark);
  const el = document.createElement("div");
  el.className = "paper-press";
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("data-paper-skip", "");
  const crease = document.createElement("i");
  el.appendChild(crease);
  root.appendChild(el);

  let presses = 0;
  let hide = 0;
  let unfold = 0;
  const place = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    el.style.transform = `translate3d(${(e.clientX - r.left).toFixed(1)}px,${(e.clientY - r.top).toFixed(1)}px,0)`;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    place(e);
    el.classList.add("on");
  };
  const onDown = (e: PointerEvent) => {
    const target = e.target as Element | null;
    // The "o" answers for itself.
    if (target?.closest(".loose-letter")) return;
    window.clearTimeout(hide);
    place(e);
    el.classList.add("on", "down");
    if (target?.closest("a,button")) return;
    // Bare paper: a crease toward the "o".
    const o = peephole.letterPoint();
    if (o && Math.hypot(o.x - e.clientX, o.y - e.clientY) > 48) {
      crease.style.transform = `rotate(${Math.atan2(o.y - e.clientY, o.x - e.clientX).toFixed(3)}rad)`;
      el.classList.add("fold");
      window.clearTimeout(unfold);
      unfold = window.setTimeout(() => el.classList.remove("fold"), 700);
    }
    if (++presses === BECKON_AT) peephole.beckon();
  };
  const onUp = (e: PointerEvent) => {
    el.classList.remove("down");
    if (e.pointerType === "touch") hide = window.setTimeout(() => el.classList.remove("on"), 350);
  };
  const onLeave = () => el.classList.remove("on", "down");

  if (first?.type === "pointerdown" && root.contains(first.target as Node)) {
    onDown(first as PointerEvent);
    window.setTimeout(() => onUp(first as PointerEvent), 240);
  }
  root.addEventListener("pointermove", onMove, { passive: true });
  root.addEventListener("pointerdown", onDown, { passive: true });
  root.addEventListener("pointerup", onUp, { passive: true });
  root.addEventListener("pointercancel", onUp, { passive: true });
  root.addEventListener("pointerleave", onLeave, { passive: true });
  return () => {
    window.clearTimeout(hide);
    window.clearTimeout(unfold);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerdown", onDown);
    root.removeEventListener("pointerup", onUp);
    root.removeEventListener("pointercancel", onUp);
    root.removeEventListener("pointerleave", onLeave);
    el.remove();
  };
}
