// Shared world layout so world.js (nature placement) and extras.js agree.

// Where each road ends
export const HUBS = {
  education: [-46, -38],
  experience: [45, -42],
  skills: [40, 10],
  projects: [21, 60],
  certs: [-27, 55],
  contact: [-50, 4],
};

// Jump ramps: centre of footprint, direction the car jumps (heading angle), size
export const RAMPS = [
  // both face away from the plaza, so you hit them driving outward
  { x: 34, z: 34, ang: Math.atan2(34, 34), w: 6.5, len: 8, h: 2.1 },
  { x: -36, z: 28, ang: Math.atan2(-36, 28), w: 6.5, len: 8, h: 2.1 },
];

export const LIGHTHOUSE = [63, 47];

// Info boards (centre x, z, width)
export const BOARDS = {
  about: [12.5, 9, 10],
  education: [-58, -42, 9],
  skills: [68, 19, 10],
  certs: [-48.5, 49.5, 13],
  contact: [-68, -9, 10],
};

// Areas kept free of trees and rocks: [x, z, radius]
export const EXTRA_BLOCKERS = [
  ...RAMPS.flatMap((r) => [
    [r.x, r.z, 9],
    [r.x + Math.sin(r.ang) * 14, r.z + Math.cos(r.ang) * 14, 9],
    [r.x - Math.sin(r.ang) * 12, r.z - Math.cos(r.ang) * 12, 6],
    [r.x - Math.sin(r.ang) * 20, r.z - Math.cos(r.ang) * 20, 6],
  ]),
  [LIGHTHOUSE[0], LIGHTHOUSE[1], 7],
  ...Object.values(BOARDS).map(([x, z, w]) => [x, z, w / 2 + 3]),
];
