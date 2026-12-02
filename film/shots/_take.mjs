// h2-h4 exterior: ONE take from the whole island down the south-east falls and water wheel, over the rim, through a
// tree canopy, down the main street to the theater's real door. h2 and h3 are windows of this one flight; h4 continues
// inside the theater scene (hidden join in the door).
import { flight } from "./_flight.mjs";
export const TAKE = flight([
  { t: 0, p: [64, 36, 60], fov: 50 },
  { t: 1.3, p: [38, 7, 37] },
  { t: 2.0, p: [24.5, 3, 22] },
  { t: 2.5, p: [21.5, 5, 15] },
  { t: 3.1, p: [20.3, 4.6, 8] },
  { t: 3.717, p: [19.2, 3.7, 0.5] },
  { t: 4.4, p: [18.6, 2.3, -9] },
  { t: 5.0, p: [16.5, 2.0, -16.6] },
  { t: 5.35, p: [10, 1.9, -18.4] },
  { t: 6.5, p: [-12, 1.9, -18.2] },
  { t: 6.95, p: [-20.5, 1.8, -17.6] },
  { t: 7.433, p: [-24, 1.5, -20.4] },
  { t: 8.2, p: [-24, 1.4, -22.6] },
], { look: 5, fov: 58 });
