import { throughDoorway } from "../../core/doorway";
import { trip, type StationId } from "../../core/subway";
import { loadSubway } from "../../scenes/lazyModes";

export { loadSubway };
/** "Go down": into the Line 5 station at `station`, under the doorway veil. */
export function goDown(station: StationId) {
  trip.from = station;
  void loadSubway();
  throughDoorway("subway");
}
