// Shared framing for the paper shots. Views are in CSS px of the 1280x720 page:
// { cx, cy } is the page point at screen centre, w the width of page across the frame.
// Heading "Joshua Koo." at 1280x720: "a" ends x=663.0, K starts 683.5, loose o 752.3-798.4,
// second o ends 844.5, then the period. KOO is the widest frame that holds only the word Koo.
export const KOO = { cx: 764.5, cy: 241.5, w: 168 };
// The page without its footer (footer starts y=653).
export const PAGE = { cx: 640, cy: 312, w: 1100 };
// Sky seen from the east rim of Home island looking out past the horizon cloud ring.
const az = (315 * Math.PI) / 180, pos = [-6 + Math.sin(az) * 60, 14, -18 + Math.cos(az) * 60];
export const SKY = { pos, target: [pos[0] + Math.sin(az) * 100, 14, pos[2] + Math.cos(az) * 100], fov: 35 };
