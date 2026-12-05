// Geek+ Gino 1 (warehouse-native wheeled humanoid, 1.68 m, 63 kg) and Geek+ M1000 (heavy-payload roll-cage AMR).
// Built in the same local frame as ST-4 (local +x forward, +z right, y up) so it reads robotPose() from gait.ts directly,
// while replacing bipedal stepping with an omnidirectional wheeled base, a telescopic lift column, dual 7-DoF arms with
// 3-finger dexterous hands, stereo-vision + 3D LiDAR perception, and 3 kW wireless fast-charging pads.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ActorState } from "../sim/actors";
import type { robotPose } from "./gait";

type Pose = ReturnType<typeof robotPose>;

const rbox = (x: number, y: number, z: number, r = 0.02) =>
  new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2 - 1e-3, y / 2 - 1e-3, z / 2 - 1e-3));
const drum = (r: number, len: number, seg = 28) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
const ringZ = (r: number, w: number, t = 0.005) => new THREE.TorusGeometry(r, t, 8, 40).scale(1, 1, w / t);

function makeGinoBadge() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#12243d";
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "#00d2ff";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 122);
  g.fillStyle = "#00d2ff";
  g.font = "800 38px Inter, sans-serif";
  g.textAlign = "center";
  g.fillText("GEEK+", 128, 56);
  g.fillStyle = "#f2f5f8";
  g.font = "700 30px 'JetBrains Mono', monospace";
  g.fillText("GINO 1", 128, 102);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildGino1() {
  const mats = {
    shell: new THREE.MeshPhysicalMaterial({ color: "#f1f4f8", roughness: 0.36, metalness: 0.05, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
    navy: new THREE.MeshStandardMaterial({ color: "#162b49", roughness: 0.42, metalness: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: "#22262c", roughness: 0.55, metalness: 0.25 }),
    metal: new THREE.MeshStandardMaterial({ color: "#8c96a3", roughness: 0.38, metalness: 0.82 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#191b1f", roughness: 0.88, metalness: 0.05 }),
    visor: new THREE.MeshPhysicalMaterial({ color: "#0b111a", roughness: 0.1, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06 }),
    cyan: new THREE.MeshStandardMaterial({ color: "#00d2ff", emissive: "#00b8e6", emissiveIntensity: 1.35, roughness: 0.3, toneMapped: false }),
  };

  const root = new THREE.Group();
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, pos: [number, number, number] = [0, 0, 0], rot?: [number, number, number]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const node = (parent: THREE.Object3D, pos: [number, number, number] = [0, 0, 0]) => {
    const g = new THREE.Group();
    g.position.set(...pos);
    parent.add(g);
    return g;
  };

  // ------------------------------------------------------------ omnidirectional wheeled base (0.58 x 0.48 m)
  const base = node(root, [0, 0, 0]);
  // lower rubber bumper skirt and sculpted navy/white upper deck
  mesh(rbox(0.58, 0.09, 0.48, 0.04), mats.dark, base, [0, 0.075, 0]);
  mesh(rbox(0.54, 0.11, 0.44, 0.045), mats.navy, base, [0, 0.155, 0]);
  mesh(rbox(0.46, 0.05, 0.38, 0.03), mats.shell, base, [-0.01, 0.22, 0]);
  // perimeter Geek+ cyan safety LED strip
  mesh(rbox(0.59, 0.016, 0.49, 0.04), mats.cyan, base, [0, 0.115, 0]);
  // front 3D SLAM LiDAR & ultrasonic sensor bay on the base nose
  mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.045, 24), mats.dark, base, [0.23, 0.23, 0]);
  mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.016, 24), mats.cyan, base, [0.23, 0.235, 0]);
  // rear 3 kW wireless fast-charging receiver pad
  mesh(rbox(0.03, 0.11, 0.24, 0.01), mats.metal, base, [-0.285, 0.12, 0]);
  mesh(rbox(0.035, 0.025, 0.16, 0.006), mats.cyan, base, [-0.288, 0.12, 0]);

  // 4 omnidirectional wheels
  const wheels: THREE.Mesh[] = [];
  for (const dx of [-0.17, 0.17]) {
    for (const dz of [-0.21, 0.21]) {
      const w = mesh(drum(0.068, 0.048, 24), mats.rubber, base, [dx, 0.068, dz]);
      mesh(drum(0.038, 0.052, 16), mats.metal, w);
      wheels.push(w);
    }
  }

  // ------------------------------------------------------------ telescopic column & articulated pelvis/waist
  // fixed outer column rising from the wheeled base
  mesh(new THREE.CylinderGeometry(0.078, 0.095, 0.46, 28), mats.navy, base, [-0.01, 0.44, 0]);
  mesh(rbox(0.13, 0.42, 0.15, 0.03), mats.dark, base, [-0.01, 0.44, 0]);

  // inner telescoping stage that moves vertically when Gino 1 squats/reaches low cartons
  const column = node(base, [0, 0.83, 0]);
  mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.34, 24), mats.metal, column, [-0.01, -0.18, 0]);
  mesh(rbox(0.19, 0.11, 0.26, 0.035), mats.navy, column, [0, -0.01, 0]);
  mesh(rbox(0.2, 0.06, 0.23, 0.025), mats.shell, column, [0.005, 0.04, 0]);

  // ------------------------------------------------------------ torso & head (1.68 m total height)
  const waist = node(column, [0, 0.08, 0]);
  mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.075, 28), mats.dark, waist, [0, -0.04, 0]);
  mesh(new THREE.TorusGeometry(0.078, 0.006, 8, 40).rotateX(Math.PI / 2), mats.cyan, waist, [0, -0.025, 0]);

  // sculpted chest shell
  const chest = new RoundedBoxGeometry(0.22, 0.35, 0.36, 4, 0.055);
  {
    const p = chest.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = 0.8 + 0.2 * Math.min(1, Math.max(0, (y + 0.175) / 0.3));
      p.setZ(i, p.getZ(i) * k);
      p.setX(i, p.getX(i) * (0.92 + 0.08 * k) + (y > 0.04 ? 0.01 : 0));
    }
    chest.computeVertexNormals();
  }
  mesh(chest, mats.shell, waist, [0.005, 0.195, 0]);
  // Geek+ navy chest trim & shoulder yoke
  mesh(rbox(0.14, 0.075, 0.48, 0.03), mats.navy, waist, [-0.005, 0.365, 0]);

  // chest ID badge ("GEEK+ / GINO 1")
  const badgeTex = makeGinoBadge();
  if (badgeTex) {
    mesh(
      new THREE.PlaneGeometry(0.115, 0.058),
      new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.45 }),
      waist,
      [0.123, 0.265, 0],
      [0, Math.PI / 2, 0],
    );
  }

  // 50 Ah rear battery module (8+ hr runtime) with 5-bar cyan LED gauge
  mesh(rbox(0.082, 0.27, 0.24, 0.024), mats.navy, waist, [-0.13, 0.18, 0]);
  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({ color: "#1d2c3f", emissive: "#00d2ff", emissiveIntensity: 0.8, roughness: 0.35 });
    bars.push(mesh(new THREE.BoxGeometry(0.005, 0.028, 0.014), m, waist, [-0.173, 0.1 + i * 0.037, 0.085]));
  }

  // neck & multi-eye stereo vision head + top 3D LiDAR puck
  mesh(new THREE.CylinderGeometry(0.034, 0.044, 0.085, 20), mats.dark, waist, [0, 0.39, 0]);
  const head = node(waist, [0, 0.42, 0]);
  mesh(rbox(0.165, 0.18, 0.165, 0.055), mats.shell, head, [0, 0.078, 0]);
  mesh(rbox(0.04, 0.095, 0.148, 0.02), mats.visor, head, [0.074, 0.082, 0]);
  mesh(rbox(0.007, 0.013, 0.112, 0.004), mats.cyan, head, [0.092, 0.115, 0]);
  // multi-eye RGB + stereo depth cameras
  for (const dz of [-0.042, 0, 0.042]) {
    mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 16).rotateZ(Math.PI / 2), mats.metal, head, [0.092, 0.074, dz]);
  }
  // top 3D LiDAR dome
  mesh(new THREE.CylinderGeometry(0.034, 0.037, 0.032, 24), mats.navy, head, [0, 0.182, 0]);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.011, 24), mats.cyan, head, [0, 0.184, 0]);

  // ------------------------------------------------------------ dual 7-DoF arms + 3-finger dexterous hands
  const U = 0.295;
  const F = 0.265;
  const arms = [0, 1].map((side) => {
    const s = side === 0 ? -1 : 1;
    const roll = node(waist, [0, 0.355, s * 0.2]);
    mesh(drum(0.052, 0.078), mats.navy, roll, [0, 0, s * 0.01]);
    mesh(ringZ(0.053, 0.009), mats.cyan, roll, [0, 0, s * 0.048]);
    mesh(new THREE.SphereGeometry(0.058, 22, 16), mats.shell, roll, [0, 0.008, s * 0.018]).scale.set(1, 0.9, 0.85);
    const pitch = node(roll);
    mesh(new THREE.CapsuleGeometry(0.041, U - 0.095, 6, 18), mats.shell, pitch, [0, -U / 2, 0]);
    // forearm roll ring (7-DoF detail)
    mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 20), mats.navy, pitch, [0, -U * 0.55, 0]);
    const elbow = node(pitch, [0, -U, 0]);
    mesh(drum(0.038, 0.082), mats.navy, elbow);
    mesh(ringZ(0.039, 0.008), mats.cyan, elbow, [0, 0, s * 0.042]);
    mesh(new THREE.CapsuleGeometry(0.034, F - 0.085, 6, 18), mats.shell, elbow, [0, -F / 2, 0]);
    const wrist = node(elbow, [0, -F, 0]);
    mesh(new THREE.SphereGeometry(0.028, 16, 12), mats.metal, wrist, [0, -0.006, 0]);
    // 3-finger dexterous hand: sculpted palm + opposing thumb (inner) + 2 multi-phalange fingers (outer)
    mesh(rbox(0.062, 0.046, 0.048, 0.01), mats.navy, wrist, [0, -0.036, 0]);
    const thumb = mesh(rbox(0.015, 0.055, 0.018, 0.005), mats.rubber, wrist, [-0.03, -0.066, 0]);
    const fingerA = mesh(rbox(0.014, 0.058, 0.014, 0.005), mats.rubber, wrist, [0.03, -0.068, -0.013]);
    const fingerB = mesh(rbox(0.014, 0.058, 0.014, 0.005), mats.rubber, wrist, [0.03, -0.068, 0.013]);
    return { roll, pitch, elbow, wrist, thumb, fingerA, fingerB };
  });

  const update = (pose: Pose, s: ActorState, soc = 0.88) => {
    // wheeled base stays level on the floor at (s.x, 0, s.z), without bipedal lateral sway
    base.position.set(s.x, 0, s.z);
    base.rotation.set(0, pose.psi, 0);
    // spin omni-wheels proportional to distance traveled
    const wheelAngle = -(s.dist / 0.068);
    for (const w of wheels) w.rotation.z = wheelAngle;
    // telescopic column adjusts smoothly for low carton lifts (pose.pel.y is ~0.83 upright, ~0.75 in lift)
    const liftY = Math.max(0.68, Math.min(0.86, pose.pel.y));
    column.position.y = liftY;
    waist.rotation.set(0, 0, -pose.lean * 0.85);
    for (const [side, A] of arms.entries()) {
      const q = pose.arms[side];
      A.roll.rotation.set(q.roll, 0, 0);
      A.pitch.rotation.set(0, 0, q.pitch);
      A.elbow.rotation.set(0, 0, q.elbow);
      A.wrist.rotation.set(0, 0, q.wrist);
      const close = 0.032 - 0.018 * q.grip;
      A.thumb.position.x = -close;
      A.fingerA.position.x = close;
      A.fingerB.position.x = close;
    }
    bars.forEach((b, i) => {
      (b.material as THREE.MeshStandardMaterial).emissiveIntensity = soc > (i + 0.5) / 5 ? 0.95 : 0.05;
    });
  };

  return { group: root, update };
}

/** Geek+ M1000 Autonomous Mobile Robot (heavy-payload under-ride / roll-cage mover). */
export function buildM1000() {
  const navy = new THREE.MeshStandardMaterial({ color: "#162b49", roughness: 0.4, metalness: 0.35 });
  const shell = new THREE.MeshStandardMaterial({ color: "#eef2f6", roughness: 0.42, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: "#20242a", roughness: 0.6, metalness: 0.25 });
  const metal = new THREE.MeshStandardMaterial({ color: "#8c96a3", roughness: 0.35, metalness: 0.8 });
  const cyan = new THREE.MeshStandardMaterial({ color: "#00d2ff", emissive: "#00b8e6", emissiveIntensity: 1.4, toneMapped: false });

  const root = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  // low-profile chassis that docks behind/under the roll cage
  add(rbox(0.86, 0.14, 0.68, 0.04), dark, [0, 0.09, 0]);
  add(rbox(0.82, 0.12, 0.64, 0.04), navy, [0, 0.18, 0]);
  add(rbox(0.68, 0.04, 0.54, 0.025), shell, [-0.03, 0.25, 0]);
  // perimeter Geek+ cyan status strip
  add(rbox(0.87, 0.018, 0.69, 0.04), cyan, [0, 0.14, 0]);
  // motorized docking & towing latch arm reaching forward (+x) to lock onto the roll cage frame
  add(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 24), metal, [0.12, 0.29, 0]);
  add(rbox(0.55, 0.06, 0.36, 0.015), metal, [0.38, 0.22, 0]);
  // front & rear 3D safety LiDAR domes
  add(new THREE.CylinderGeometry(0.04, 0.045, 0.05, 20), dark, [0.36, 0.28, 0]);
  add(new THREE.CylinderGeometry(0.041, 0.041, 0.016, 20), cyan, [0.36, 0.285, 0]);

  const update = (_pose: Pose, s: ActorState) => {
    root.position.set(s.x, 0, s.z);
    root.rotation.set(0, s.psi, 0);
  };
  return { group: root, update };
}

