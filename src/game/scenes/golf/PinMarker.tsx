/**
 * Where the hole is, always: a tag over the flag with the distance while it
 * is on screen, an arrow pinned to the screen edge pointing at it when it
 * is not. GolfApp projects the flag each frame into `pinView`; this reads
 * it on animation frames (inline styles only: no CSS, no React renders).
 */
import { useEffect, useRef } from "react";

/** Written by GolfApp: the flag top in screen fractions, and whether it shows. */
export const pinView = { on: false, x: 0.5, y: 0.5, off: false, angle: 0, text: "" };

export function PinMarker() {
  const tag = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLDivElement>(null);
  const glyph = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = tag.current,
        a = arrow.current;
      if (!t || !a) return;
      const v = pinView;
      const show = v.on && !v.off;
      t.style.display = show ? "block" : "none";
      a.style.display = v.on && v.off ? "block" : "none";
      if (v.text !== last) {
        t.textContent = `⛳ ${v.text}`;
        if (label.current) label.current.textContent = ` ${v.text}`;
        last = v.text;
      }
      if (show) t.style.transform = `translate(${v.x * innerWidth}px, ${v.y * innerHeight}px) translate(-50%, -130%)`;
      else if (v.on) {
        // Clamped to a margin inside the frame, pointing toward the flag.
        const m = 56;
        const cx = Math.min(innerWidth - m, Math.max(m, v.x * innerWidth)),
          cy = Math.min(innerHeight - 190, Math.max(150, v.y * innerHeight));
        a.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
        if (glyph.current) glyph.current.style.transform = `rotate(${v.angle}rad)`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const base: React.CSSProperties = {
    position: "fixed",
    left: 0,
    top: 0,
    display: "none",
    padding: "3px 8px",
    borderRadius: 999,
    background: "var(--glass-fill, rgb(19 33 44 / .88))",
    border: "var(--glass-edge, 1px solid #e6f0ff45)",
    color: "#fff",
    font: "600 12px var(--font-ui, system-ui, sans-serif)",
    whiteSpace: "nowrap",
    pointerEvents: "none",
  };
  return (
    <>
      <div ref={tag} style={base} aria-hidden="true" />
      <div ref={arrow} style={base} aria-hidden="true">
        <span ref={glyph} style={{ display: "inline-block" }}>
          ➤
        </span>
        <span ref={label} />
      </div>
    </>
  );
}
