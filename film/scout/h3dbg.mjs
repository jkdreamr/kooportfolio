// h3 with per-frame timing reported through pageerror (the only page channel render.mjs prints): finds the frame that hangs.
import shot from "../shots/h3.mjs";
const inner = shot.frame.toString();
export default { ...shot, id: "h3dbg", frame: { toString: () => `(t, f, fps) => { const now = performance.now(), last = window.__dbgT || now; window.__dbgT = now; queueMicrotask(() => { throw new Error("DBG f=" + f + " prev_ms=" + Math.round(now - last)); }); return (${inner})(t, f, fps); }` } };
