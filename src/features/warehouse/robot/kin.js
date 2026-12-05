// The ST-4's math: one task clock tau (seconds into a 1-tote pick-and-place cycle) and every pose and readout as a
// function of it. No three.js in here.
//
//  1. A footstep plan: walk 3.6 m to a carton-flow rack, pick a 400 x 300 mm Euro tote, turn 180° in six steps, walk
//     back, set the tote on a conveyor, turn again. Each step is 0.12 s of double support and 0.43 s of swing.
//  2. Balance by the linear inverted pendulum (LIPM). The zero-moment point (ZMP) is planned on the feet; the centre
//     of mass that keeps it there is the ZMP convolved with exp(-|t|/Tc) / 2Tc, Tc = sqrt(zc/g). That kernel is the
//     exact bounded solution of x'' = (x - p) / Tc², done once at load over the periodic cycle.
//  3. The pelvis rides so the whole-body centre of mass (legs, torso lean, arms, the tote and its load) lands on that
//     trajectory: a heavier tote moves the hips back.
//  4. Closed-form IK: 6-DoF legs (yaw, roll, pitch, knee, ankle pitch, ankle roll) put each sole flat on its planned
//     footprint; 4-DoF arms put the grippers on the tote's handles.
//  5. Joint torques from statics: the ground reaction force of each foot points from its centre of pressure to the
//     centre of mass (an LIPM property), plus the weight of every segment below the joint.
// Units: metres, seconds, kilograms, radians. World: y up, robot forward is local +x, local +z its right side.

export const G = 9.81;
export const DIM = {
  L1: 0.4, // thigh, hip pitch axis to knee
  L2: 0.4, // shank, knee to ankle
  ankle: 0.085, // ankle axis above the sole
  hipW: 0.1, // hip joint half-spacing
  hipDrop: 0.07, // pelvis centre to hip axis
  footL: 0.23,
  footW: 0.105,
  footFwd: 0.035, // sole centre ahead of the ankle
  waist: 0.1, // pelvis centre to waist yaw/pitch joint
  shY: 0.36, // waist joint to shoulder line
  shW: 0.205, // shoulder half-width
  neck: 0.43,
  U: 0.3, // upper arm
  F: 0.27, // forearm, elbow to wrist
  hand: 0.075, // wrist to grip point
};
// lumped masses (kg), 68 kg in all; the torso carries the 2.2 kWh pack
export const MASS = {pelvis: 8, torso: 30, head: 3, thigh: 5, shank: 3, foot: 1, upper: 2.2, fore: 1.6, hand: 0.7, tote: 1.6};
export const M_ROBOT = MASS.pelvis + MASS.torso + MASS.head + 2 * (MASS.thigh + MASS.shank + MASS.foot + MASS.upper + MASS.fore + MASS.hand);
export const RATED = {hipYaw: 90, hipRoll: 200, hipPitch: 250, knee: 300, anklePitch: 150, ankleRoll: 90, waist: 180, shoulder: 100, elbow: 60};
export const ZC = 0.9; // centre-of-mass height the gait holds
export const TC = Math.sqrt(ZC / G); // 0.303 s
export const GAIT = {ds: 0.12, ss: 0.43, turnSs: 0.4, step: 0.45, clear: 0.075, hip: 0.76};
export const STEP_T = GAIT.ds + GAIT.ss;
export const TOTE = {w: 0.4, d: 0.3, h: 0.22, grip: 0.05}; // grip: handle slot below the rim
// the cell: conveyor ahead of the start (robot faces -x there), rack 3.6 m down the aisle (+x)
export const SITE = {D: 3.6, slotX: 0.4, slotY: 0.56, lane: 0.32, tilt: (4 * Math.PI) / 180, beltFwd: 0.48, beltY: 0.74, beltW: 0.46, beltV: 0.35};

const W = DIM.hipW;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
const ss = (a, b, t) => smoother((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
// heading frame: forward and left on the ground (x, z) for yaw psi (three's rotation.y)
const fwd = (p) => [Math.cos(p), -Math.sin(p)];
const left = (p) => [-Math.sin(p), -Math.cos(p)];

// ------------------------------------------------------------ the plan
// feet: 0 = left, 1 = right. A footprint is [x, z, yaw] of the ankle axis' ground point.
const place = (c, psi, foot) => {
  const l = left(psi);
  const s = foot === 0 ? 1 : -1;
  return [c[0] + l[0] * W * s, c[1] + l[1] * W * s, psi];
};
export const PLAN = (() => {
  const steps = []; // {foot, t0, t1 (swing), from, to, ds0 (double support start)}
  const phases = []; // {name, key, t0, t1}
  const feet = [place([0, 0], 0, 0), place([0, 0], 0, 1)];
  let t = 0;
  const step = (foot, to, ss = GAIT.ss, ds = GAIT.ds) => {
    const ds0 = t;
    t += ds;
    steps.push({foot, ds0, t0: t, t1: t + ss, from: feet[foot].slice(), to: to.slice()});
    feet[foot] = to.slice();
    t += ss;
  };
  const walk = (c0, psi, dist, first, key, name) => {
    const t0 = t;
    const f = fwd(psi);
    const n = Math.round(dist / GAIT.step);
    let foot = first;
    for (let k = 1; k <= n; k++) {
      const d = k * GAIT.step;
      step(foot, place([c0[0] + f[0] * d, c0[1] + f[1] * d], psi, foot), GAIT.ss, k === 1 ? 0.22 : GAIT.ds);
      foot = 1 - foot;
    }
    // closing step: the trailing foot comes alongside
    step(foot, place([c0[0] + f[0] * dist, c0[1] + f[1] * dist], psi, foot));
    t += 0.2;
    phases.push({key, name, t0, t1: t});
    return [c0[0] + f[0] * dist, c0[1] + f[1] * dist];
  };
  const turn = (c, psi0, key, name) => {
    const t0 = t;
    const yaws = [36, 72, 108, 144, 180, 180].map((d) => psi0 + (d * Math.PI) / 180);
    yaws.forEach((y, i) => step(i % 2, place(c, y, i % 2), GAIT.turnSs, i === 0 ? 0.2 : GAIT.ds));
    t += 0.2;
    phases.push({key, name, t0, t1: t});
  };
  const stand = (dur, key, name) => {
    phases.push({key, name, t0: t, t1: t + dur});
    t += dur;
  };
  const c1 = walk([0, 0], 0, SITE.D, 1, 'out', 'WALK TO RACK');
  stand(4.4, 'pick', 'PICK TOTE');
  turn(c1, 0, 'turn1', 'TURN 180°');
  walk(c1, Math.PI, SITE.D, 1, 'back', 'CARRY TO CONVEYOR');
  stand(3.6, 'place', 'PLACE ON BELT');
  turn([0, 0], Math.PI, 'turn2', 'TURN 180°');
  return {steps, phases, T: t};
})();
export const CYCLE = PLAN.T;
const wrapT = (tau) => ((tau % CYCLE) + CYCLE) % CYCLE;
export const phaseAt = (tau) => {
  const u = wrapT(tau);
  return PLAN.phases.find((p) => u >= p.t0 && u < p.t1) || PLAN.phases[PLAN.phases.length - 1];
};

// the swing: a quintic along the ground, a lift of 16 s²(1-s)² up to the clearance, yaw eased with it
const SOLE = (fp) => {
  const f = fwd(fp[2]);
  return [fp[0] + f[0] * DIM.footFwd, fp[1] + f[1] * DIM.footFwd];
};
/** Both feet at cycle time u: ankle ground point, yaw, lift, and whether the foot bears weight. */
export const feetAt = (tau) => {
  const u = wrapT(tau);
  const out = [null, null];
  // the last step each foot took before u, or the first one it will take
  for (const foot of [0, 1]) {
    let last = null;
    for (const s of PLAN.steps) if (s.foot === foot && s.t0 <= u) last = s;
    if (!last) {
      // before its first step of the cycle the foot stands where the cycle starts (and ends, one turn of yaw later)
      const first = PLAN.steps.find((st) => st.foot === foot);
      out[foot] = {x: first.from[0], z: first.from[1], yaw: first.from[2], lift: 0, swing: 0, contact: 1, s: 1};
      continue;
    }
    if (u >= last.t1) out[foot] = {x: last.to[0], z: last.to[1], yaw: last.to[2], lift: 0, swing: 0, contact: 1, s: 1};
    else {
      const s = (u - last.t0) / (last.t1 - last.t0);
      const h = smoother(s);
      out[foot] = {
        x: lerp(last.from[0], last.to[0], h),
        z: lerp(last.from[1], last.to[1], h),
        yaw: lerp(last.from[2], last.to[2], h),
        lift: GAIT.clear * 16 * s * s * (1 - s) * (1 - s) * Math.min(1, Math.hypot(last.to[0] - last.from[0], last.to[1] - last.from[1]) / 0.25 + 0.4),
        swing: 1,
        contact: 0,
        s,
      };
    }
  }
  return out;
};

// ------------------------------------------------------------ ZMP plan and the LIPM centre of mass
// zmpRef(u): the planned ZMP and how the weight is shared between the feet (wR = right foot's share)
const zmpRef = (tau) => {
  const u = wrapT(tau);
  const F = feetAt(u);
  const pL = SOLE([F[0].x, F[0].z, F[0].yaw]);
  const pR = SOLE([F[1].x, F[1].z, F[1].yaw]);
  let wR = 0.5;
  for (const s of PLAN.steps) {
    if (u >= s.t0 && u < s.t1) {
      wR = s.foot === 0 ? 1 : 0;
      break;
    }
    if (u >= s.ds0 && u < s.t0) {
      // double support before a swing: weight flows onto the foot that stays (from mid-stance on a fresh start)
      const prev = PLAN.steps[PLAN.steps.indexOf(s) - 1];
      const start = !prev || prev.t1 < s.ds0 - 1e-6 ? 0.5 : s.foot === 0 ? 0 : 1;
      const end = s.foot === 0 ? 1 : 0;
      wR = lerp(start, end, smoother((u - s.ds0) / (s.t0 - s.ds0)));
      break;
    }
  }
  // after a walk's closing step the weight settles back to both feet
  const ph = phaseAt(u);
  if (ph.key === 'pick' || ph.key === 'place') wR = 0.5;
  else {
    const inPh = PLAN.steps.filter((st) => st.ds0 >= ph.t0 - 1e-9 && st.t1 <= ph.t1 + 1e-9);
    const lastStep = inPh[inPh.length - 1];
    if (lastStep && u >= lastStep.t1) wR = lerp(lastStep.foot === 0 ? 0 : 1, 0.5, smoother((u - lastStep.t1) / 0.2));
  }
  return {x: lerp(pL[0], pR[0], wR), z: lerp(pL[1], pR[1], wR), wR, pL, pR};
};
const DT = 1 / 200;
const NT = Math.round(CYCLE / DT);
const ZX = new Float64Array(NT);
const ZZ = new Float64Array(NT);
const CX = new Float64Array(NT);
const CZ = new Float64Array(NT);
{
  for (let i = 0; i < NT; i++) {
    const p = zmpRef(i * DT);
    ZX[i] = p.x;
    ZZ[i] = p.z;
  }
  // circular convolution with the LIPM kernel, truncated at 6 Tc (weight left out < 0.3%)
  const R = Math.ceil((6 * TC) / DT);
  const ker = new Float64Array(2 * R + 1);
  let sum = 0;
  for (let k = -R; k <= R; k++) sum += ker[k + R] = Math.exp(-Math.abs(k * DT) / TC);
  for (let k = 0; k < ker.length; k++) ker[k] /= sum;
  for (let i = 0; i < NT; i++) {
    let x = 0;
    let z = 0;
    for (let k = -R; k <= R; k++) {
      const j = (((i + k) % NT) + NT) % NT;
      x += ker[k + R] * ZX[j];
      z += ker[k + R] * ZZ[j];
    }
    CX[i] = x;
    CZ[i] = z;
  }
}
const tab = (A, tau) => {
  const v = wrapT(tau) / DT;
  const i = Math.floor(v);
  const k = v - i;
  return A[i % NT] * (1 - k) + A[(i + 1) % NT] * k;
};
/** The LIPM centre of mass on the ground plane, its velocity and acceleration. */
export const comAt = (tau) => {
  const h = 0.01;
  const x = tab(CX, tau);
  const z = tab(CZ, tau);
  const x0 = tab(CX, tau - h);
  const x1 = tab(CX, tau + h);
  const z0 = tab(CZ, tau - h);
  const z1 = tab(CZ, tau + h);
  return {x, z, vx: (x1 - x0) / (2 * h), vz: (z1 - z0) / (2 * h), ax: (x1 - 2 * x + x0) / (h * h), az: (z1 - 2 * z + z0) / (h * h)};
};
export const zmpAt = (tau) => zmpRef(tau);
/** The whole cycle's CoM path, for the floor overlay. */
export const COM_PATH = Array.from({length: Math.ceil(NT / 4)}, (_, i) => [CX[i * 4], CZ[i * 4]]);

// ------------------------------------------------------------ the task: posture, hands and the tote
const PICK = PLAN.phases.find((p) => p.key === 'pick');
const PLACE = PLAN.phases.find((p) => p.key === 'place');
// pick and place beats, seconds into each phase
export const PICK_EV = {reach: 0.2, at: 1.5, close: [1.55, 1.95], lift: 2.05, out: 2.35, carry: 3.3};
export const PLACE_EV = {reach: 0.15, down: 1.55, open: [1.65, 2.0], back: 2.05, rest: 3.0};
export const PICK_T = PICK.t0;
export const PLACE_T = PLACE.t0;
export const TOTE_OUT_T = PICK.t0 + PICK_EV.out; // the tote leaves its lane, the queue rolls forward
export const RELEASE_T = PLACE.t0 + PLACE_EV.open[1];

/** Posture by phase: hip height, torso pitch (forward +), and the knees' squat. */
const postureAt = (u) => {
  let hip = GAIT.hip;
  let pitch = 0.05;
  const kp = (u - PICK.t0) / 1;
  if (u >= PICK.t0 - 0.4 && u < PICK.t1 + 0.4) {
    const a = ss(PICK.t0 + PICK_EV.reach - 0.2, PICK.t0 + PICK_EV.at, u);
    const b = ss(PICK.t0 + PICK_EV.out, PICK.t0 + PICK_EV.carry + 0.4, u);
    hip = lerp(GAIT.hip, 0.68, a * (1 - b));
    pitch = lerp(0.05, 0.34, a * (1 - b));
  }
  if (u >= PLACE.t0 - 0.4 && u < PLACE.t1 + 0.4) {
    const a = ss(PLACE.t0 + PLACE_EV.reach - 0.1, PLACE.t0 + PLACE_EV.down, u);
    const b = ss(PLACE.t0 + PLACE_EV.back, PLACE.t0 + PLACE_EV.rest + 0.3, u);
    hip = lerp(GAIT.hip, 0.74, a * (1 - b));
    pitch = lerp(0.05, 0.2, a * (1 - b));
  }
  return {hip, pitch, kp};
};
// carry pose: the grip points in the heading frame, relative to the pelvis centre
const CARRY = {f: 0.38, y: 0.13};
const READY = {f: 0.3, y: 0.08};
const gripHalf = TOTE.w / 2 + 0.012;
/** World grip points for both hands, the IK weight, the grip closure and where the tote is. */
const handsAt = (u, pel, psi) => {
  const f = fwd(psi);
  const l = left(psi);
  const bodyPt = (fw, y, side) => [pel.x + f[0] * fw + l[0] * gripHalf * side, pel.y + y, pel.z + f[1] * fw + l[1] * gripHalf * side];
  const carry = (side) => bodyPt(CARRY.f, CARRY.y, side);
  const ready = (side) => bodyPt(READY.f, READY.y, side);
  // the tote's slot and belt spots in world
  const slot = [SITE.D + SITE.slotX, SITE.slotY + TOTE.h - TOTE.grip, 0];
  const belt = [-SITE.beltFwd, SITE.beltY + TOTE.h - TOTE.grip, 0];
  // a handle of a tote centred at c facing heading psiT; side +1 is the robot's left hand
  const at = (c, side, out = 0, psiT = 0) => {
    const lt = left(psiT);
    return [c[0] + lt[0] * (gripHalf + out) * side, c[1], c[2] + lt[1] * (gripHalf + out) * side];
  };
  let w = 0;
  let grip = 0;
  let hands = null;
  let tote = null; // {held, x, y, z, yaw}
  const mixP = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const pick = u >= PICK.t0 && u < PICK.t1;
  const turn1 = PLAN.phases.find((p) => p.key === 'turn1');
  const back = PLAN.phases.find((p) => p.key === 'back');
  const place = u >= PLACE.t0 && u < PLACE.t1;
  if (pick) {
    const v = u - PICK.t0;
    const E = PICK_EV;
    w = ss(0, E.reach + 0.5, v);
    grip = ss(E.close[0], E.close[1], v);
    hands = [1, -1].map((side) => {
      // ready → just outside the handles → in onto them → up over the lip → out of the lane → carry
      const pre = at(slot, side, 0.06);
      const on = at(slot, side, 0);
      const up = [on[0], on[1] + 0.03, on[2]];
      const outP = [on[0] - 0.12, on[1] + 0.035, on[2]];
      if (v < E.at) return mixP(ready(side), pre, ss(E.reach, E.at - 0.35, v));
      if (v < E.close[0]) return mixP(pre, on, ss(E.at - 0.35, E.at, v));
      if (v < E.lift + 0.25) return mixP(on, up, ss(E.lift, E.lift + 0.25, v));
      if (v < E.out + 0.3) return mixP(up, outP, ss(E.lift + 0.25, E.out + 0.3, v));
      return mixP(outP, carry(side), ss(E.out + 0.3, E.carry, v));
    });
  } else if (u >= PICK.t1 && u < PLACE.t0) {
    w = 1;
    grip = 1;
    hands = [carry(1), carry(-1)];
  } else if (place) {
    const v = u - PLACE.t0;
    const E = PLACE_EV;
    w = 1 - ss(E.back + 0.3, E.rest + 0.5, v);
    grip = 1 - ss(E.open[0], E.open[1], v);
    hands = [1, -1].map((side) => {
      const over = at([belt[0], belt[1] + 0.06, belt[2]], side, 0, Math.PI);
      const on = at(belt, side, 0, Math.PI);
      const off = at(belt, side, 0.06, Math.PI);
      if (v < E.down - 0.45) return mixP(carry(side), over, ss(E.reach, E.down - 0.45, v));
      if (v < E.open[0]) return mixP(over, on, ss(E.down - 0.45, E.down, v));
      if (v < E.back) return on;
      if (v < E.back + 0.4) return mixP(on, off, ss(E.back, E.back + 0.4, v));
      return mixP(off, ready(side), ss(E.back + 0.4, E.rest, v));
    });
  }
  // the tote rides the hands from the grip closing to the grip opening
  const held = (pick && u - PICK.t0 >= PICK_EV.close[1] - 0.05) || (u >= PICK.t1 && u < PLACE.t0) || (place && u - PLACE.t0 < PLACE_EV.open[0] + 0.05);
  if (held && hands) {
    const m = mixP(hands[0], hands[1], 0.5);
    // the tote's yaw: the lane's (0) until it clears the lane, then the body's
    let yaw = psi;
    if (pick) yaw = lerp(0, psi, ss(PICK_EV.out, PICK_EV.carry, u - PICK.t0));
    if (place) yaw = lerp(psi, Math.PI, ss(PLACE_EV.reach, PLACE_EV.down, u - PLACE.t0));
    tote = {held: 1, x: m[0], y: m[1] - (TOTE.h - TOTE.grip), z: m[2], yaw};
  }
  return {w, grip, hands, tote, ready: [ready(1), ready(-1)]};
};

// ------------------------------------------------------------ inverse kinematics
// 2-link IK in a sagittal plane: target (ax, ay) from the root, ay < 0 below it; bend +1 knee forward, -1 elbow back
const ik2 = (ax, ay, a, b, bend) => {
  const L = clamp(Math.hypot(ax, ay), 0.05, (a + b) * 0.9995);
  const cosK = clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1);
  const k = Math.PI - Math.acos(cosK);
  const phi = Math.atan2(ax, -ay);
  const beta = Math.acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1));
  return {q: phi + bend * beta, k};
};
// rotate a world-frame offset into a frame yawed by psi (inverse of three's rotation.y)
const unyaw = (v, psi) => {
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  // R_y(psi) maps local (x, z) to world (c x + s z, -s x + c z); invert
  return [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]];
};
const yawV = (v, psi) => {
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
};
// rotate about local z (lean forward = negative rotation)
const rotZ = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
const rotX = (v, a) => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Leg IK: hip joint and ankle target in world, pelvis yaw and foot yaw. Returns the six joint angles. */
const legIK = (hip, ankle, psiP, psiF) => {
  const hipYaw = psiF - psiP;
  const d = unyaw(sub3(ankle, hip), psiF); // into the hip-yaw frame (pelvis yaw + hip yaw = foot yaw)
  const roll = Math.atan2(-d[2], -d[1]);
  const ay = -Math.hypot(d[1], d[2]);
  const {q, k} = ik2(d[0], ay, DIM.L1, DIM.L2, 1);
  return {hipYaw, hipRoll: roll, hipPitch: q, knee: k, anklePitch: -(q - k), ankleRoll: -roll};
};
/** Arm IK in the torso frame: shoulder to wrist offset v. Returns shoulder roll, shoulder pitch, elbow, wrist. */
const armIK = (v, handAngle) => {
  const r2 = Math.hypot(v[1], v[2]);
  const roll = r2 < 0.05 ? 0 : Math.atan2(-v[2], -v[1]);
  const {q, k} = ik2(v[0], -r2, DIM.U, DIM.F, -1);
  return {roll, pitch: q, elbow: k, wrist: handAngle - (q + k)};
};

// ------------------------------------------------------------ the pose
const DEF_PAYLOAD = 8;
/**
 * Everything at task time tau for a tote load (kg, contents only). Pure: the same tau and load give the same pose.
 * Joint angles follow three's conventions in robot.js: pitch is rotation about the joint's local z.
 */
export function poseAt(tau, payload = DEF_PAYLOAD) {
  const u = wrapT(tau);
  const F = feetAt(u);
  const com = comAt(u);
  const zmp = zmpRef(u);
  const pos = postureAt(u);
  // pelvis yaw: the mean of the feet
  const psi = (F[0].yaw + F[1].yaw) / 2;
  const f = fwd(psi);
  const l = left(psi);
  // provisional pelvis on the CoM, then the hands, then the mass balance moves it so the whole CoM sits on the plan
  let pel = {x: com.x, y: pos.hip + DIM.hipDrop, z: com.z};
  let H = handsAt(u, pel, psi);
  const mTote = MASS.tote + payload;
  const held = H.tote ? 1 : 0;
  // forward offset of the upper body's mass from the pelvis centre (heading frame)
  const lean = pos.pitch;
  const torsoF = Math.sin(lean) * 0.22 * MASS.torso + Math.sin(lean) * (DIM.neck + 0.1) * MASS.head;
  const armF = (side) => {
    if (!H.hands || H.w < 0.01) return 0;
    const h = H.hands[side ? 1 : 0];
    return H.w * ((h[0] - pel.x) * f[0] + (h[2] - pel.z) * f[1]);
  };
  const armsF = (armF(0) + armF(1)) * 0.5 * (MASS.upper * 0.5 + MASS.fore + MASS.hand);
  const toteF = held ? mTote * (H.tote.x - pel.x) * f[0] + mTote * (H.tote.z - pel.z) * f[1] : 0;
  const Mall = M_ROBOT + (held ? mTote : 0);
  const shift = (torsoF + armsF + toteF) / Mall;
  pel = {x: com.x - f[0] * shift, y: pos.hip + DIM.hipDrop, z: com.z - f[1] * shift};
  // the tote is placed and picked in the world, so the hands are recomputed for the moved pelvis
  H = handsAt(u, pel, psi);

  // legs
  const legs = [0, 1].map((side) => {
    const s = side === 0 ? -1 : 1; // local z: right is +
    const hip = add3([pel.x, pel.y, pel.z], yawV([0, -DIM.hipDrop, s * W], psi));
    const ft = F[side];
    const ankle = [ft.x, DIM.ankle + ft.lift, ft.z];
    const q = legIK(hip, ankle, psi, ft.yaw);
    return {...q, hip, ankle, foot: ft};
  });

  // torso and arms
  const waist = [pel.x, pel.y + DIM.waist, pel.z];
  const shoulderW = (side) => add3(waist, yawV(rotZ([0, DIM.shY, side * DIM.shW], -lean), psi));
  // arm swing from the feet: an arm goes forward as the opposite foot does
  const spread = (F[1].x - F[0].x) * f[0] + (F[1].z - F[0].z) * f[1]; // right foot ahead of left, metres
  const arms = [0, 1].map((side) => {
    const s = side === 0 ? -1 : 1;
    const sw = (side === 0 ? 1 : -1) * spread * 0.55;
    const swing = {roll: -s * 0.07, pitch: sw - lean * 0.6, elbow: 0.32 + Math.max(0, sw) * 0.4, wrist: -0.12};
    let ik = swing;
    const sh = shoulderW(s);
    if (H.hands && H.w > 0.001) {
      const g = H.hands[side];
      // the grip point sits a hand-length ahead of the wrist along the hand, which points along the body's heading
      const hf = [Math.cos(psi), 0, -Math.sin(psi)];
      const wr = sub3(g, scl3(hf, DIM.hand));
      // shoulder → wrist in the torso frame: un-yaw, then un-lean
      const v = rotZ(unyaw(sub3(wr, sh), psi), lean);
      const a = armIK(v, Math.PI / 2 + lean);
      ik = {roll: lerp(swing.roll, a.roll, H.w), pitch: lerp(swing.pitch, a.pitch, H.w), elbow: lerp(swing.elbow, a.elbow, H.w), wrist: lerp(swing.wrist, a.wrist, H.w)};
    }
    return {...ik, shoulder: sh, grip: H.grip};
  });

  const ph = phaseAt(u);
  return {u, psi, pel, lean, legs, arms, com, zmp, tote: H.tote, grip: H.grip, phase: ph, payload, held, mass: Mall};
}

// ------------------------------------------------------------ forward kinematics (world points of every joint)
/** Joint centres and axes of one leg, from its angles; the same chain robot.js builds. */
export function legFK(pose, side) {
  const g = pose.legs[side];
  const s = side === 0 ? -1 : 1;
  const psiF = pose.psi + g.hipYaw;
  // frames as functions taking a local vector to world
  const hip = g.hip;
  const Ryaw = (v) => yawV(v, psiF);
  const Rroll = (v) => Ryaw(rotX(v, g.hipRoll));
  const Rpitch = (v) => Rroll(rotZ(v, g.hipPitch));
  const knee = add3(hip, Rpitch([0, -DIM.L1, 0]));
  const Rknee = (v) => Rroll(rotZ(v, g.hipPitch - g.knee));
  const ankle = add3(knee, Rknee([0, -DIM.L2, 0]));
  const Rank = (v) => Rroll(rotZ(v, g.hipPitch - g.knee + g.anklePitch));
  const Rfoot = (v) => Rank(rotX(v, g.ankleRoll));
  const sole = add3(ankle, Rfoot([DIM.footFwd, -DIM.ankle, 0]));
  return {
    hip,
    knee,
    ankle,
    sole,
    axes: {hipYaw: [0, 1, 0], hipRoll: Ryaw([1, 0, 0]), hipPitch: Rroll([0, 0, 1]), knee: Rroll([0, 0, 1]), anklePitch: Rroll([0, 0, 1]), ankleRoll: Rfoot([1, 0, 0])},
    s,
  };
}
export function armFK(pose, side) {
  const a = pose.arms[side];
  const R0 = (v) => yawV(rotZ(v, -pose.lean), pose.psi);
  const Rr = (v) => R0(rotX(v, a.roll));
  const Rp = (v) => Rr(rotZ(v, a.pitch));
  const elbow = add3(a.shoulder, Rp([0, -DIM.U, 0]));
  const Re = (v) => Rr(rotZ(v, a.pitch + a.elbow));
  const wrist = add3(elbow, Re([0, -DIM.F, 0]));
  const Rw = (v) => Rr(rotZ(v, a.pitch + a.elbow + a.wrist));
  const grip = add3(wrist, Rw([0, -DIM.hand, 0]));
  return {shoulder: a.shoulder, elbow, wrist, grip, axes: {shoulder: Rr([0, 0, 1]), elbow: Rr([0, 0, 1])}};
}

// ------------------------------------------------------------ torques (quasi-static, LIPM ground reaction)
const torqueAbout = (j, axis, forces) => {
  let t = 0;
  for (const [p, F] of forces) t += dot(cross(sub3(p, j), F), axis);
  return t;
};
/** Joint torques (N·m) of both legs and both arms, and the ground reaction per foot. */
export function torquesAt(pose) {
  const M = pose.mass;
  const c = [pose.com.x, ZC, pose.com.z];
  const wR = pose.zmp.wR;
  const out = {legs: [], arms: [], grf: []};
  for (const side of [0, 1]) {
    const K = legFK(pose, side);
    const share = side === 1 ? wR : 1 - wR;
    const cop = [K.sole[0], 0, K.sole[2]];
    // GRF along CoP → CoM, vertical part carrying the foot's share of the weight
    const k = (M * G * share) / ZC;
    const Fg = [(c[0] - pose.zmp.x) * k, M * G * share, (c[2] - pose.zmp.z) * k];
    out.grf.push(Fg[1]);
    const mid = (a, b) => scl3(add3(a, b), 0.5);
    const grav = (m) => [0, -m * G, 0];
    const footC = K.sole;
    const shankC = mid(K.knee, K.ankle);
    const thighC = mid(K.hip, K.knee);
    const ext = [[cop, Fg], [footC, grav(MASS.foot)]];
    const ext2 = [...ext, [shankC, grav(MASS.shank)]];
    const ext3 = [...ext2, [thighC, grav(MASS.thigh)]];
    out.legs.push({
      hipYaw: torqueAbout(K.hip, K.axes.hipYaw, ext3),
      hipRoll: torqueAbout(K.hip, K.axes.hipRoll, ext3),
      hipPitch: torqueAbout(K.hip, K.axes.hipPitch, ext3),
      knee: torqueAbout(K.knee, K.axes.knee, ext2),
      anklePitch: torqueAbout(K.ankle, K.axes.anklePitch, ext),
      ankleRoll: torqueAbout(K.ankle, K.axes.ankleRoll, ext),
    });
  }
  const mLoad = pose.held ? MASS.tote + pose.payload : 0;
  for (const side of [0, 1]) {
    const A = armFK(pose, side);
    const mid = (a, b) => scl3(add3(a, b), 0.5);
    const g = (m) => [0, -m * G, 0];
    const fore = [[mid(A.elbow, A.wrist), g(MASS.fore)], [A.grip, g(MASS.hand + mLoad / 2)]];
    out.arms.push({
      shoulder: torqueAbout(A.shoulder, A.axes.shoulder, [[mid(A.shoulder, A.elbow), g(MASS.upper)], ...fore]),
      elbow: torqueAbout(A.elbow, A.axes.elbow, fore),
    });
  }
  // the waist pitch carries the torso, head, arms and tote ahead of it
  const waist = [pose.pel.x, pose.pel.y + DIM.waist, pose.pel.z];
  const up = rotZ([0, 1, 0], -pose.lean);
  const torsoC = add3(waist, yawV(scl3(up, 0.22), pose.psi));
  const headC = add3(waist, yawV(scl3(up, DIM.neck + 0.1), pose.psi));
  const ax = yawV([0, 0, 1], pose.psi);
  const wf = [[torsoC, [0, -MASS.torso * G, 0]], [headC, [0, -MASS.head * G, 0]]];
  for (const side of [0, 1]) {
    const A = armFK(pose, side);
    wf.push([A.elbow, [0, -(MASS.upper + MASS.fore) * G, 0]], [A.grip, [0, -(MASS.hand + mLoad / 2) * G, 0]]);
  }
  out.waist = torqueAbout(waist, ax, wf);
  return out;
}

// the joints on the console, in the order the isolated leg's labels appear
export const LEG_JOINTS = [
  ['hipYaw', 'HIP YAW'],
  ['hipRoll', 'HIP ROLL'],
  ['hipPitch', 'HIP PITCH'],
  ['knee', 'KNEE'],
  ['anklePitch', 'ANKLE PITCH'],
  ['ankleRoll', 'ANKLE ROLL'],
];
const JOINT_KEYS = ['hipYaw', 'hipRoll', 'hipPitch', 'knee', 'anklePitch', 'ankleRoll'];
/** Electrical power (W): |τ·ω| of every leg joint, shoulder and elbow over a drive efficiency, plus the computer. */
export function powerAt(tau, payload) {
  const h = 0.02;
  const p0 = poseAt(tau - h, payload);
  const p1 = poseAt(tau + h, payload);
  const pm = poseAt(tau, payload);
  const T = torquesAt(pm);
  let mech = 0;
  for (const side of [0, 1]) {
    for (const k of JOINT_KEYS) mech += Math.abs(T.legs[side][k] * (p1.legs[side][k] - p0.legs[side][k])) / (2 * h);
    mech += Math.abs(T.arms[side].shoulder * (p1.arms[side].pitch - p0.arms[side].pitch)) / (2 * h);
    mech += Math.abs(T.arms[side].elbow * (p1.arms[side].elbow - p0.arms[side].elbow)) / (2 * h);
  }
  mech += Math.abs(T.waist * (p1.lean - p0.lean)) / (2 * h);
  // copper losses hold torque even when a joint is still: ~ k τ²
  let hold = 0;
  for (const side of [0, 1]) for (const k of JOINT_KEYS) hold += 0.0016 * T.legs[side][k] ** 2;
  return {watts: 140 + mech / 0.82 + hold, mech, pose: pm, torque: T};
}
export const BATTERY_WH = 2200;
