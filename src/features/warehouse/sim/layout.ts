// The concept distribution centre, in metres (x east, z south, y up). Modelled on a high-volume retail distribution
// centre flow: containers in, decant to totes, an ASRS for pallets, an AMR mini-load for totes, pick-to-light
// stations, conveyors and a sorter, then roll cages out to store lorries. It is a compressed, single-building
// concept (72 x 44 m) illustrating an end-to-end automated DC.

export type V2 = [number, number];

export const HALL = { x0: -36, x1: 36, z0: -22, z1: 22, h: 12 };

// inbound: three container doors on the west wall, one pallet door north of them
export const IN_DOCKS = [12, 4, -4];
export const PALLET_DOCK_Z = -13;
export const CONTAINER = { L: 12.03, W: 2.35, H: 2.69 }; // 40 ft high-cube, inside
// a floor-loaded container holds ~1,200 cartons of mixed household goods (estimate); the wall recedes as it empties
export const CONTAINER_CYCLE_S = 420;

// receiving and decant: one decant table per container line
export const DECANT_X = -20.5;
export const NOSE_MIN_X = -34.6; // the extendable conveyor's reach into the doorway
export const LINE_END_X = -21.6;

// storage: pallet ASRS along the back (south) wall, AMR mini-load in front of it
export const ASRS = { x0: -11, x1: 9, aisles: [-11.5, -16.5], rackZ: [-9.6, -13.4, -14.6, -18.4, -19.6], levels: 8, bay: 1.35, levelH: 1.25 };
export const MINILOAD = { x0: -11, x1: 8.5, rows: [19, 15, 11, 7, 3, -1], aisles: [17, 13, 9, 5, 1], levels: 9, bay: 0.62, levelH: 0.42 };
export const MINI_INFEED_X = -12.6;

// pick-to-light goods-to-person stations
export const STATIONS = [16, 10, 4, -2];
export const STATION_X = 12.4;
export const PUTWALL_X = 14.6;

// sorter loop and the store chutes
export const SORTER = { x0: 18.5, x1: 26.5, z0: -6, z1: 16 };
export const CHUTES = [14, 9, 4, -1];
export const CAGE_X = 29;
// where a full roll cage waits for its mover, clear of the chute's end
export const CAGE_SPOT = CAGE_X + 1.0;

// outbound: store lorries on the east wall
export const OUT_DOCKS = [14, 6, -2, -10];
export const LORRY = { L: 7.2, W: 2.4, H: 2.5 };

// people and robots off the line
export const CONTROL_ROOM = { x: -28, z: -18.6, w: 9, d: 6 };
export const CHARGERS: V2[] = [
  [24, -17.5],
  [26, -17.5],
  [28, -17.5],
  [30, -17.5],
];

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const frac = (x: number) => x - Math.floor(x);

// named floor areas, for the pins, the highlight and the "where" label of every process step
export type ZoneKey = "inbound" | "decant" | "palletDock" | "pallet" | "miniload" | "pick" | "sort" | "outbound" | "control" | "charge";
export const ZONES: Record<ZoneKey, { name: string; x0: number; x1: number; z0: number; z1: number }> = {
  inbound: { name: "Inbound container docks", x0: -36, x1: -22.8, z0: -7.2, z1: 21 },
  decant: { name: "Receiving & decant", x0: -22.8, x1: -12.9, z0: -7.2, z1: 21 },
  palletDock: { name: "Pallet receiving", x0: -36, x1: -13, z0: -15.2, z1: -9.2 },
  pallet: { name: "Pallet ASRS", x0: -12.6, x1: 9.6, z0: -21, z1: -9.2 },
  miniload: { name: "AMR mini-load storage", x0: -12.9, x1: 10, z0: -7.2, z1: 21 },
  pick: { name: "Pick-to-light stations", x0: 10, x1: 16.6, z0: -7.2, z1: 21 },
  sort: { name: "Sorter & chutes", x0: 16.6, x1: 27.6, z0: -7.2, z1: 21 },
  outbound: { name: "Outbound docks & lorries", x0: 27.6, x1: 36, z0: -12, z1: 21 },
  control: { name: "Control room (WMS)", x0: -32.5, x1: -23.5, z0: -21.6, z1: -15.6 },
  charge: { name: "ST-4 battery swap", x0: 22.5, x1: 31.5, z0: -21, z1: -15.5 },
};
