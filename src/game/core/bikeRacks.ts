import { KOREA_PICNIC } from "./koreaDistrict";
import { PICNIC_SEATS } from "./koreaRiverSpots";
import { PLAZA } from "./koreaPlaza";

/**
 * Bike rack walk solids [x, z, halfX, halfZ], sized to the bikes drawn by
 * world/bike/racks: Home and Korea in world space, Stanford's in campus
 * parcel-local units (campusDistrict scales and turns them). Understory
 * planting keeps off them.
 */
export const BIKE_RACK_SOLIDS = {
  home: [[-35, -7, 0.75, 0.75]],
  korea: [
    [KOREA_PICNIC[0] - 9, KOREA_PICNIC[1] - 3, 0.75, 1.75],
    // The Cyclist's own bike, parked by his picnic mat.
    [PICNIC_SEATS[1][0] - 1.5, PICNIC_SEATS[1][1] - 0.3, 0.4, 0.75],
    // The share-bike dock on the Sejong plaza: five bikes facing +z.
    [...PLAZA.dock, 1.5, 0.8],
  ],
  campus: [
    [-27.2, 0.35, 1.1, 1.6],
    [-9, 11.2, 2, 1.1],
  ],
} as const;
