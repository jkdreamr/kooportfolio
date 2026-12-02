// Smoke shot: a rising arc around the Home island.
export default {
  id: "probe",
  duration: 2,
  path: { keys: [
    { t: 0, pos: [150, 60, 190], target: [0, 5, 0], fov: 32 },
    { t: 1, pos: [60, 30, 120], target: [0, 8, 0], fov: 38, roll: 0.12 },
    { t: 2, pos: [-40, 18, 70], target: [0, 6, 0], fov: 45 },
  ] },
};
