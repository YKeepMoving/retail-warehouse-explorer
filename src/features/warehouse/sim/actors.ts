// Who works where, as pure functions of time. Every actor is a loop of moves and holds; the same loop is staffed by
// a person (Hermes3D's avatar) or an ST-4 humanoid depending on the mode, and the shift decides who is on the floor:
// today's DC runs two day shifts with the lines idle overnight; with humanoids the repetitive lifting lines keep
// running at night under a remote supervisor. Fixed automation (ASRS cranes, AMRs, conveyors) runs in both.
import {
  ASRS,
  CAGE_SPOT,
  CHARGERS,
  CHUTES,
  CONTAINER_CYCLE_S,
  CONTROL_ROOM,
  DECANT_X,
  frac,
  IN_DOCKS,
  lerp,
  LINE_END_X,
  MINI_INFEED_X,
  MINILOAD,
  OUT_DOCKS,
  PALLET_DOCK_Z,
  smooth,
  STATION_X,
  STATIONS,
  type V2,
} from "./layout";

export type Mode = "today" | "st4" | "geekplus";
export type Shift = "day" | "night";
export type Act = "walk" | "stand" | "carry" | "lift" | "push" | "pick" | "scan" | "charge";
export type Hold = "carton" | "tote" | null;
export type ActorState = {
  x: number;
  z: number;
  /** heading, three.js rotation.y with local +x forward */
  psi: number;
  walking: boolean;
  /** metres walked so far, for the gait phase */
  dist: number;
  act: Act;
  hold: Hold;
};
export type Kind = "human" | "robot";
export type RobotModel = "st4" | "gino1" | "m1000";
export type Actor = {
  id: string;
  kind: Kind;
  model?: RobotModel;
  role: string;
  zone: ZoneKey;
  at: (t: number) => ActorState;
};
export type ZoneKey = "inbound" | "decant" | "pallet" | "miniload" | "pick" | "sort" | "outbound" | "control" | "charge";

const headingOf = (dx: number, dz: number) => Math.atan2(-dz, dx);
const FACE = { east: 0, west: Math.PI, north: Math.PI / 2, south: -Math.PI / 2 };

// ------------------------------------------------------------ a loop of segments
type Seg = { d: number; to?: V2; act: Act; face?: number; hold?: Hold };
export function loopActor(start: V2, segs: Seg[], offset = 0) {
  const pts: V2[] = [start];
  const t0: number[] = [];
  const d0: number[] = [];
  let T = 0;
  let D = 0;
  for (const s of segs) {
    const a = pts[pts.length - 1];
    const b = s.to ?? a;
    t0.push(T);
    d0.push(D);
    T += s.d;
    D += Math.hypot(b[0] - a[0], b[1] - a[1]);
    pts.push(b);
  }
  return (t: number): ActorState => {
    const loops = Math.floor((t + offset) / T);
    const c = t + offset - loops * T;
    let i = 0;
    while (i < segs.length - 1 && c >= t0[i + 1]) i++;
    const s = segs[i];
    const a = pts[i];
    const b = pts[i + 1];
    const k = (c - t0[i]) / s.d;
    const moving = !!s.to && (a[0] !== b[0] || a[1] !== b[1]);
    const e = moving ? smooth(k) : 0;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // the face of a hold, else the way it walks; held faces fall back to the last move's heading
    let psi = s.face ?? (moving ? headingOf(b[0] - a[0], b[1] - a[1]) : NaN);
    if (Number.isNaN(psi)) {
      for (let j = i; j >= 0; j--) {
        const sj = segs[j];
        if (sj.face !== undefined) {
          psi = sj.face;
          break;
        }
        const p = pts[j];
        const q = pts[j + 1];
        if (sj.to && (p[0] !== q[0] || p[1] !== q[1])) {
          psi = headingOf(q[0] - p[0], q[1] - p[1]);
          break;
        }
      }
      if (Number.isNaN(psi)) psi = 0;
    }
    return {
      x: lerp(a[0], b[0], e),
      z: lerp(a[1], b[1], e),
      psi,
      walking: moving && k > 0.02 && k < 0.98,
      dist: loops * D + d0[i] + L * e,
      act: moving && s.act === "stand" ? "walk" : s.act,
      hold: s.hold ?? null,
    };
  };
}
const still = (p: V2, psi: number, act: Act) => (): ActorState => ({ x: p[0], z: p[1], psi, walking: false, dist: 0, act, hold: null });

// ------------------------------------------------------------ inbound: the container wall and its unloaders
/** How far into the container the carton wall has receded (0 full, 1 empty) and the face's x. */
export const containerAt = (dock: number, t: number) => {
  const p = frac((t + dock * 131) / CONTAINER_CYCLE_S);
  return { p, faceX: -36.9 - p * 10.6 };
};
export const UNLOAD_P = 6.4; // seconds per carton per handler
export const noseX = (dock: number, t: number) => Math.min(-34.6, containerAt(dock, t).faceX + 1.35);
const unloader = (dock: number, k: number) => (t: number): ActorState => {
  const z = IN_DOCKS[dock] + (k ? 0.62 : -0.62);
  const c = frac((t + k * UNLOAD_P * 0.5 + dock * 1.7) / UNLOAD_P);
  const { faceX } = containerAt(dock, t);
  const wall = faceX + 0.62;
  const nose = noseX(dock, t) + 0.35;
  const loops = Math.floor((t + k * UNLOAD_P * 0.5 + dock * 1.7) / UNLOAD_P);
  const stride = Math.abs(nose - wall);
  if (c < 0.24) return { x: wall, z, psi: FACE.west, walking: false, dist: loops * 2 * stride, act: "lift", hold: c > 0.16 ? "carton" : null };
  if (c < 0.46) {
    const e = smooth((c - 0.24) / 0.22);
    return { x: lerp(wall, nose, e), z, psi: FACE.east, walking: true, dist: loops * 2 * stride + e * stride, act: "carry", hold: "carton" };
  }
  if (c < 0.6) return { x: nose, z, psi: FACE.east, walking: false, dist: (loops * 2 + 1) * stride, act: "carry", hold: c < 0.55 ? "carton" : null };
  const e = smooth((c - 0.6) / 0.4);
  return { x: lerp(nose, wall, e), z, psi: FACE.west, walking: e > 0.02 && e < 0.98, dist: (loops * 2 + 1) * stride + e * stride, act: "walk", hold: null };
};
/** Moments a carton lands on the line, for the conveyor stream: [time placed, x of the nose then]. */
export const cartonDrops = (dock: number, t: number, window: number) => {
  const out: [number, number][] = [];
  for (const k of [0, 1]) {
    const off = k * UNLOAD_P * 0.5 + dock * 1.7;
    const nNow = Math.floor((t + off) / UNLOAD_P);
    for (let n = nNow; n > nNow - Math.ceil(window / UNLOAD_P) - 1; n--) {
      const tp = n * UNLOAD_P - off + 0.55 * UNLOAD_P;
      if (tp <= t && tp > t - window) out.push([tp, noseX(dock, tp)]);
    }
  }
  return out;
};

// ------------------------------------------------------------ the roster for a mode and shift
export function roster(mode: Mode, shift: Shift): Actor[] {
  const A: Actor[] = [];
  const day = shift === "day";
  const robot = mode !== "today";
  const geek = mode === "geekplus";
  const humanoidModel: RobotModel = geek ? "gino1" : "st4";
  const lineKind: Kind = robot ? "robot" : "human";
  const lines = day || robot;
  const add = (id: string, kind: Kind, role: string, zone: ZoneKey, at: Actor["at"], model?: RobotModel) =>
    A.push({ id, kind, model: kind === "robot" ? (model ?? humanoidModel) : undefined, role, zone, at });

  // inbound unloading: two handlers per container
  if (lines)
    IN_DOCKS.forEach((_, d) => {
      add(`unload-${d}-a`, lineKind, "Container unload", "inbound", unloader(d, 0));
      add(`unload-${d}-b`, lineKind, "Container unload", "inbound", unloader(d, 1));
    });
  if (robot && day)
    add("dock-lead", "human", "Dock lead", "inbound", loopActor([-31.5, 8], [
      { d: 6, act: "scan", face: FACE.west },
      { d: 5, to: [-31.5, -0.2], act: "stand" },
      { d: 6, act: "scan", face: FACE.west },
      { d: 5, to: [-31.5, 8], act: "stand" },
    ]));

  // decant: open each carton, split it into totes for the mini-load
  if (lines)
    IN_DOCKS.forEach((z, d) => add(`decant-${d}`, lineKind, "Decant to totes", "decant", loopActor([DECANT_X, z + 1.05], [
      { d: 2.2, act: "pick", face: FACE.north },
      { d: 1.2, act: "lift", face: FACE.north, hold: "carton" },
      { d: 2.6, act: "pick", face: FACE.north },
    ], d * 1.3)));
  if (robot && day) add("qc", "human", "QC inspector", "decant", loopActor([-18.6, 9], [
    { d: 7, act: "scan", face: FACE.west },
    { d: 6, to: [-18.6, -1], act: "stand" },
    { d: 7, act: "scan", face: FACE.west },
    { d: 6, to: [-18.6, 9], act: "stand" },
  ]));

  // goods-to-person pick-to-light: today four pickers on the day shift; with humanoids two people and two robots by
  // day, four robots overnight
  STATIONS.forEach((z, s) => {
    const kind: Kind = !robot ? "human" : day ? (s < 2 ? "human" : "robot") : "robot";
    if (!day && !robot) return;
    add(`pick-${s}`, kind, "Pick-to-light", "pick", loopActor([STATION_X + 1.0, z], [
      { d: 1.6, act: "pick", face: FACE.west },
      { d: 1.4, act: "pick", face: FACE.east, hold: "tote" },
      { d: 0.6, act: "stand", face: FACE.east },
    ], s * 0.9));
  });

  // in Geek+ mode, a Gino 1 handles sorter exceptions & recirculation on the south loop
  if (geek) {
    add("sort-gino", "robot", "Sorter exceptions", "sort", loopActor([25.5, -6.8], [
      { d: 3.2, act: "pick", face: FACE.north, hold: "tote" },
      { d: 4.0, to: [19.5, -6.8], act: "carry", hold: "tote" },
      { d: 2.2, act: "lift", face: FACE.north },
      { d: 4.0, to: [25.5, -6.8], act: "stand" },
    ]), "gino1");
  }

  // outbound: roll cages from the chutes into the store lorries (in Geek+ mode, M1000 AMRs haul the heavy cages)
  if (lines)
    [0, 1, 2].forEach((i) => {
      const zc = CHUTES[i];
      const zd = OUT_DOCKS[i];
      add(`cage-${i}`, lineKind, "Roll cage loading", "outbound", loopActor([CAGE_SPOT - 0.95, zc], [
        { d: 2.5, act: "push", face: FACE.east },
        { d: 2.8, to: [33.4, zc], act: "push" },
        { d: 2.6, to: [33.4, zd], act: "push" },
        { d: 3.2, to: [38.2, zd], act: "push" },
        { d: 1.6, act: "stand", face: FACE.east },
        { d: 3.0, to: [33.4, zd], act: "stand" },
        { d: 2.4, to: [33.4, zc + 1.3], act: "stand" },
        { d: 2.8, to: [CAGE_SPOT - 0.95, zc + 1.3], act: "stand" },
        { d: 1.0, to: [CAGE_SPOT - 0.95, zc], act: "stand" },
        { d: 2.5, act: "stand", face: FACE.east },
      ], i * 7.1), geek ? "m1000" : "st4");
    });
  if (robot && day) add("despatch", "human", "Despatch checker", "outbound", loopActor([32.2, 10], [
    { d: 6, act: "scan", face: FACE.east },
    { d: 6, to: [32.2, -6], act: "stand" },
    { d: 6, act: "scan", face: FACE.east },
    { d: 6, to: [32.2, 10], act: "stand" },
  ]));
  if (geek && !day) add("despatch-gino", "robot", "Despatch checker", "outbound", loopActor([32.2, 10], [
    { d: 5, act: "scan", face: FACE.east },
    { d: 5, to: [32.2, -6], act: "stand" },
    { d: 5, act: "scan", face: FACE.east },
    { d: 5, to: [32.2, 10], act: "stand" },
  ]), "gino1");

  // control room and the humanoid fleet's chargers
  const cr = CONTROL_ROOM;
  if (day) {
    add("planner-1", "human", "Replenishment planner", "control", still([cr.x - 2, cr.z - 1], FACE.south, "scan"));
    add("planner-2", "human", "WMS controller", "control", still([cr.x + 1.5, cr.z - 1], FACE.south, "scan"));
  }
  if (robot) {
    add("fleet", "human", geek ? (day ? "Geek+ RMS supervisor" : "Remote RMS supervisor") : (day ? "Robot fleet supervisor" : "Night supervisor"), "control", still([cr.x + 0.2, cr.z + 1.2], FACE.south, "scan"));
    CHARGERS.slice(0, geek ? 1 : 2).forEach((p, i) =>
      add(`charge-${i}`, "robot", geek ? "3 kW wireless charge" : "Charging · 15-min swap", "charge", still([p[0], p[1] - 0.6], FACE.south, "charge"), humanoidModel),
    );
  }
  if (!day && !robot) add("security", "human", "Night security", "control", loopActor([-30, -8], [
    { d: 14, to: [20, -8], act: "stand" },
    { d: 3, act: "stand", face: FACE.south },
    { d: 14, to: [-30, -8], act: "stand" },
    { d: 3, act: "stand", face: FACE.north },
  ]));
  return A;
}

// ------------------------------------------------------------ fixed automation
/** The forklift shuttling pallets from the pallet door to the ASRS infeed (people drive it in both modes). */
export const forkliftAt = loopActor([-33, PALLET_DOCK_Z], [
  { d: 3, act: "lift", face: FACE.west },
  { d: 9, to: [-15.2, PALLET_DOCK_Z], act: "carry", hold: "carton" },
  { d: 2.4, to: [-13.4, ASRS.aisles[0]], act: "carry", hold: "carton" },
  { d: 2.5, act: "lift", face: FACE.east },
  { d: 2.4, to: [-15.2, PALLET_DOCK_Z], act: "stand" },
  { d: 9, to: [-33, PALLET_DOCK_Z], act: "stand" },
]);
/** Stacker crane in an ASRS aisle: mast x and carriage height. */
export const craneAt = (aisle: number, t: number) => {
  const T = 17 + aisle * 3;
  const c = frac((t + aisle * 5) / T);
  const run = c < 0.5 ? smooth(c / 0.42) : 1 - smooth((c - 0.5) / 0.42);
  const lift = 0.5 + 0.5 * Math.sin((t + aisle) * 0.45);
  return { x: lerp(-10.2, 8.2, run), y: 0.4 + lift * 8.6 };
};
/** AMR mini-load robots: fetch a tote in an aisle, bring it to a station, take it back. */
export const AMRS = Array.from({ length: 8 }, (_, i) => {
  const az = MINILOAD.aisles[i % MINILOAD.aisles.length];
  const sz = STATIONS[i % STATIONS.length];
  const xr = -9 + ((i * 5.3) % 16);
  return loopActor([xr, az], [
    { d: 3.2, act: "lift", face: FACE.east },
    { d: (10.2 - xr) / 1.6 + 1, to: [10.2, az], act: "carry", hold: "tote" },
    { d: Math.abs(sz - az) / 1.6 + 1, to: [10.2, sz], act: "carry", hold: "tote" },
    { d: 1.2, to: [11.2, sz], act: "carry", hold: "tote" },
    { d: 3.6, act: "carry", hold: "tote", face: FACE.east },
    { d: 1.2, to: [10.2, sz], act: "carry", hold: "tote" },
    { d: Math.abs(sz - az) / 1.6 + 1, to: [10.2, az], act: "carry", hold: "tote" },
    { d: (10.2 - xr) / 1.6 + 1, to: [xr, az], act: "carry", hold: "tote" },
  ], i * 4.7);
});
export const amrRunning = (mode: Mode, shift: Shift) => shift === "day" || mode !== "today";
export const linesRunning = (mode: Mode, shift: Shift) => shift === "day" || mode !== "today";
// tote streams off the decant tables into the mini-load infeed
export const TOTE_LINE = { x0: DECANT_X + 0.9, x1: MINI_INFEED_X, period: 7.5, speed: 0.55 };
export { LINE_END_X };
