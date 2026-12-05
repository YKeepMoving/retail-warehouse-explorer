// A general walking gait for the ST-4 on the warehouse floor. The task-specific LIPM plan in kin.js only knows the
// pick-and-place cycle; here the gait phase comes from the distance walked, so the stance foot never slides: in one
// stride (two steps, 0.9 m) each foot spends 60% on the floor moving back under the hips at walking speed and 40%
// swinging forward with a 75 mm lift. Feet and arms then go through the same closed-form IK as the teardown model.
import type { Act, ActorState } from "../sim/actors";

const DIM = { L1: 0.4, L2: 0.4, ankle: 0.085, hipW: 0.1, hipDrop: 0.07 };
const STRIDE = 0.9;
const STANCE = 0.6;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
const ik2 = (ax: number, ay: number) => {
  const a = DIM.L1;
  const b = DIM.L2;
  const L = clamp(Math.hypot(ax, ay), 0.05, (a + b) * 0.9995);
  const k = Math.PI - Math.acos(clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1));
  const phi = Math.atan2(ax, -ay);
  const beta = Math.acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1));
  return { q: phi + beta, k };
};

type Arm = { roll: number; pitch: number; elbow: number; wrist: number };
// arm poses per activity, left arm; the right mirrors the roll
const ARMS: Record<Act, (t: number, side: number) => Arm> = {
  walk: () => ({ roll: 0.07, pitch: 0, elbow: 0.32, wrist: -0.12 }),
  stand: () => ({ roll: 0.07, pitch: 0.05, elbow: 0.25, wrist: -0.1 }),
  carry: () => ({ roll: 0.16, pitch: 0.62, elbow: 1.18, wrist: 0.2 }),
  lift: () => ({ roll: 0.14, pitch: 1.05, elbow: 0.35, wrist: 0.2 }),
  push: () => ({ roll: 0.1, pitch: 1.22, elbow: 0.4, wrist: 0 }),
  pick: (t, side) => {
    const w = 0.5 + 0.5 * Math.sin(t * 2.6 + side * Math.PI);
    return { roll: 0.1, pitch: 0.55 + 0.5 * w, elbow: 1.0 - 0.45 * w, wrist: 0.3 };
  },
  scan: (t, side) => (side ? { roll: 0.06, pitch: 0.05, elbow: 0.25, wrist: -0.1 } : { roll: 0.1, pitch: 0.55, elbow: 1.4, wrist: 0.2 + 0.05 * Math.sin(t) }),
  charge: () => ({ roll: 0.05, pitch: 0.0, elbow: 0.12, wrist: 0 }),
};
// hip height (hip axis above the floor) and torso lean per activity
const BODY: Record<Act, { hip: number; lean: number }> = {
  walk: { hip: 0.76, lean: 0.05 },
  stand: { hip: 0.78, lean: 0.03 },
  carry: { hip: 0.75, lean: 0.02 },
  lift: { hip: 0.68, lean: 0.32 },
  push: { hip: 0.74, lean: 0.16 },
  pick: { hip: 0.77, lean: 0.12 },
  scan: { hip: 0.78, lean: 0.06 },
  charge: { hip: 0.7, lean: 0.0 },
};

export type GaitMemory = { act: Act; prev: Act; since: number; walk: number; psi: number; init: boolean };
export const newGaitMemory = (): GaitMemory => ({ act: "stand", prev: "stand", since: -9, walk: 0, psi: 0, init: false });

/** A kin.js-shaped pose for robot.update(), from the actor's state; mem smooths activity changes and turning. */
export function robotPose(s: ActorState, t: number, dt: number, mem: GaitMemory) {
  if (!mem.init) Object.assign(mem, { init: true, act: s.act, prev: s.act, psi: s.psi, since: -9 });
  if (s.act !== mem.act) Object.assign(mem, { prev: mem.act, act: s.act, since: t });
  mem.walk += ((s.walking ? 1 : 0) - mem.walk) * (1 - Math.exp(-dt / 0.15));
  let d = s.psi - mem.psi;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  mem.psi += d * (1 - Math.exp(-dt / 0.12));
  const k = smooth((t - mem.since) / 0.35);
  const B0 = BODY[mem.prev];
  const B1 = BODY[mem.act];
  const w = mem.walk;
  const hip = lerp(lerp(B0.hip, B1.hip, k), 0.76, w);
  const lean = lerp(B0.lean, B1.lean, k) * (1 - 0.6 * w) + 0.05 * w;
  const phase = s.dist / STRIDE;
  // pelvis: a small sway over the stance foot and a 12 mm bob at each step
  const sway = 0.025 * Math.sin(phase * Math.PI * 2) * w;
  const bob = -0.012 * Math.abs(Math.cos(phase * Math.PI * 2)) * w;
  const pelY = hip + DIM.hipDrop + bob;
  const legs = [0, 1].map((side) => {
    const p = (((phase + (side ? 0.5 : 0)) % 1) + 1) % 1;
    let u;
    let lift = 0;
    if (p < STANCE) u = STRIDE * 0.3 - (p / STANCE) * STRIDE * 0.6;
    else {
      const q = (p - STANCE) / (1 - STANCE);
      u = -STRIDE * 0.3 + STRIDE * 0.6 * smooth(q);
      lift = 0.075 * Math.sin(Math.PI * q);
    }
    u *= w;
    lift *= w;
    // hip to ankle in the pelvis frame; the sway shifts the pelvis sideways over the feet
    const ax = u;
    const ay = DIM.ankle + lift - (pelY - DIM.hipDrop);
    const az = -sway;
    const roll = Math.atan2(-az, -ay);
    const r = ik2(ax, -Math.hypot(ay, az));
    return { hipYaw: 0, hipRoll: roll, hipPitch: r.q, knee: r.k, anklePitch: -(r.q - r.k), ankleRoll: -roll, u };
  });
  const spread = legs[1].u - legs[0].u;
  const arms = [0, 1].map((side) => {
    const a0 = ARMS[mem.prev](t, side);
    const a1 = ARMS[mem.act](t, side);
    const sw = (side === 0 ? 1 : -1) * spread * 0.55;
    const walkArm = { roll: 0.07, pitch: sw - lean * 0.6, elbow: 0.32 + Math.max(0, sw) * 0.4, wrist: -0.12 };
    const busy = mem.act === "carry" || mem.act === "push";
    const wa = busy ? 0 : w;
    const mix = (key: keyof Arm) => lerp(lerp(a0[key], a1[key], k), walkArm[key], wa);
    const s2 = side === 0 ? 1 : -1;
    return { roll: mix("roll") * s2, pitch: mix("pitch"), elbow: mix("elbow"), wrist: mix("wrist"), grip: busy || mem.act === "lift" ? 1 : 0 };
  });
  const c = Math.cos(mem.psi);
  const sn = Math.sin(mem.psi);
  // the sway is sideways in the body frame: local +z is the robot's right
  return {
    psi: mem.psi,
    pel: { x: s.x + sn * sway, y: pelY, z: s.z + c * sway },
    lean,
    legs,
    arms,
    grip: arms[0].grip,
  };
}
