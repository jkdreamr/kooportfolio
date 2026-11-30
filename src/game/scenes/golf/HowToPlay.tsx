/**
 * How to play: one skimmable card (the pause card's frame, no new CSS),
 * from the tee sheet, the pause card and the "?" chip in play. Control
 * glyphs follow the last input: keys, mouse/trackpad, or touch.
 */
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";

type Input = "keys" | "mouse" | "touch";
/** Who opened the card, so Close goes back there. */
export const useHelp = create<{ from: null | "sheet" | "pause" | "play" }>(() => ({ from: null }));
let lastInput: Input = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? "touch" : "keys";

const K = ({ children }: { children: React.ReactNode }) => <kbd className="golf-kbd">{children}</kbd>;

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const [input, setInput] = useState<Input>(lastInput);
  const ref = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
        return;
      }
      setInput((lastInput = "keys"));
    };
    const ptr = (e: PointerEvent) => setInput((lastInput = e.pointerType === "touch" || e.pointerType === "pen" ? "touch" : "mouse"));
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", ptr, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", ptr, true);
    };
  }, []);
  const keys = input === "keys";
  const tap = input === "touch" ? "Tap" : "Click";
  return (
    <section className="golf-pause" role="dialog" aria-modal="true" aria-labelledby="golf-help-title">
      <h2 id="golf-help-title">How to play</h2>
      <p className="golf-note">Get the ball in the hole in as few strokes as you can. Showing {keys ? "keyboard" : input === "touch" ? "touch" : "mouse / trackpad"} controls.</p>
      <div className="golf-rules">
        <b>The swing: three presses</b>
        <ul>
          <li>{keys ? <><K>Space</K> (or <K>K</K>)</> : <>{tap} <b>Swing</b></>} once to start the backswing.</li>
          <li>Again to set power as the bar rises: the top is full carry.</li>
          <li>A third time as the bar comes back across the green line: early pulls, late pushes.</li>
          <li>Putts take two: start, then power. The meter shows metres.</li>
        </ul>
        <b>Before you swing</b>
        <ul>
          <li>Aim: {keys ? <><K>A</K> <K>D</K> or <K>←</K> <K>→</K> (<K>Shift</K> for fine)</> : <>drag on the course, or ↺ ↻</>}. The dots show a flat, windless shot.</li>
          <li>Club: {keys ? <><K>J</K> <K>L</K></> : <>◀ ▶</>}. The ring is where it carries.</li>
          <li>Shot type {keys ? <K>I</K> : "chip"} (full, punch, chip, flop); draw / fade {keys ? <><K>U</K> <K>O</K></> : "chips"} curve it.</li>
          <li>Wind: the arrow and speed, top left. Into you plays longer; across drifts the ball.</li>
          <li>Lie: rough, sand and slopes cost distance; the chip under the distance says which.</li>
          <li>Map: {keys ? <K>V</K> : <>{tap} <b>Map</b></>} for the view from above.</li>
        </ul>
        <b>On the green</b>
        <ul>
          <li>The grid&apos;s arrows run downhill; the yellow dots are the caddie&apos;s read. Aim above the hole on a slope.</li>
        </ul>
        <b>Scoring</b>
        <ul>
          <li>Par is the target. One under is a birdie, two under an eagle; one over a bogey.</li>
          <li>Penalties add a stroke. Double par is the most a hole can cost; the ball is picked up there.</li>
          <li>Between shots you ride the cart to your ball: {keys ? <K>Space</K> : tap} skips.</li>
        </ul>
      </div>
      <button ref={ref} className="primary-button" onClick={onClose}>
        Got it
      </button>
    </section>
  );
}
