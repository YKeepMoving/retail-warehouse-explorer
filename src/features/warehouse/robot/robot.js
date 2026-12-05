// Copied from the TearDown ST-4 humanoid (sims/humanoid-shared). Joint chain and dimensions shared with the warehouse gait.
// The ST-4 itself, built from lathed shells, rounded boxes and actuator drums. The node tree is the joint chain of
// kin.js, one Object3D per joint axis: pelvis → hip yaw → hip roll → hip pitch → knee → ankle pitch → ankle roll,
// and waist → shoulder roll → shoulder pitch → elbow → wrist. update(pose, torques) writes the solved angles into it;
// nothing is animated by hand. The right leg (the one the console isolates) carries its own materials so it can turn
// to x-ray while the rest ghosts out, and every big actuator has an accent ring that glows with its share of rated
// torque.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {DIM, RATED, TOTE} from './kin.js';

const V2 = THREE.Vector2;

const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg);
const rbox = (x, y, z, r = 0.02) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2 - 1e-3, y / 2 - 1e-3, z / 2 - 1e-3));
// a drum with its axis along z
const drum = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
const ringZ = (r, w, t = 0.006) => new THREE.TorusGeometry(r, t, 8, 48).scale(1, 1, w / t);

export function buildRobot(P) {
  const mk = (o) => {
    const m = {
      shell: new THREE.MeshPhysicalMaterial({color: P.shell, roughness: 0.46, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.45}),
      dark: new THREE.MeshStandardMaterial({color: P.dark, roughness: 0.55, metalness: 0.25}),
      metal: new THREE.MeshStandardMaterial({color: P.metal, roughness: 0.45, metalness: 0.8, envMapIntensity: 0.5}),
      rubber: new THREE.MeshStandardMaterial({color: P.rubber, roughness: 0.9, metalness: 0}),
      ...o,
    };
    for (const k of Object.keys(m)) m[k].transparent = true;
    return m;
  };
  const mats = mk({
    visor: new THREE.MeshPhysicalMaterial({color: '#121417', roughness: 0.12, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08}),
    glow: new THREE.MeshStandardMaterial({color: '#dfe9ee', emissive: '#cfe6f2', emissiveIntensity: 0.55, roughness: 0.4}),
  });
  const hero = mk({});
  // inside the x-rayed leg: the aluminium spar and the parts a shell hides
  hero.spar = new THREE.MeshStandardMaterial({color: P.spar, roughness: 0.4, metalness: 0.85, envMapIntensity: 0.55});
  hero.copper = new THREE.MeshStandardMaterial({color: '#b26d3c', roughness: 0.4, metalness: 0.7});
  hero.rod = new THREE.MeshStandardMaterial({color: P.metal, roughness: 0.32, metalness: 0.9, envMapIntensity: 0.5});
  const accentCol = new THREE.Color(P.accent);
  const rings = []; // {mesh, key, side}
  const ringMat = () => new THREE.MeshStandardMaterial({color: P.dark, emissive: accentCol, emissiveIntensity: 0, roughness: 0.5, metalness: 0.2});

  const root = new THREE.Group();
  const shadowy = (o) => {
    o.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return o;
  };
  const mesh = (geo, mat, parent, pos = [0, 0, 0], rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    parent.add(m);
    return m;
  };
  const node = (parent, pos = [0, 0, 0]) => {
    const g = new THREE.Group();
    g.position.set(...pos);
    parent.add(g);
    return g;
  };

  // ------------------------------------------------------------ pelvis
  const pelvis = node(root);
  mesh(rbox(0.2, 0.13, 0.3, 0.04), mats.dark, pelvis, [0, -0.01, 0]);
  mesh(rbox(0.21, 0.07, 0.26, 0.03), mats.shell, pelvis, [0.005, 0.045, 0]);
  // a belt plate ahead
  mesh(rbox(0.03, 0.08, 0.2, 0.012), mats.shell, pelvis, [0.1, -0.01, 0]);

  // ------------------------------------------------------------ legs
  const legs = [0, 1].map((side) => {
    const s = side === 0 ? -1 : 1;
    const isHero = side === 1;
    const M = isHero ? hero : mats;
    const yaw = node(pelvis, [0, -DIM.hipDrop, s * DIM.hipW]);
    // hip yaw motor hangs from the pelvis
    mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.07, 28), M.dark, yaw, [0, DIM.hipDrop - 0.055, 0]);
    const roll = node(yaw);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 28).rotateZ(Math.PI / 2), M.dark, roll, [-0.01, 0.0, 0]);
    const pitch = node(roll);
    // hip pitch drum on the outside of the thigh
    mesh(drum(0.068, 0.07), M.dark, pitch, [0, 0, s * 0.052]);
    mesh(drum(0.05, 0.075), M.metal, pitch, [0, 0, s * 0.056]);
    const hr = mesh(ringZ(0.069, 0.012), ringMat(), pitch, [0, 0, s * 0.088]);
    rings.push({mesh: hr, key: 'hipPitch', side});
    // thigh: a lathed shell from the hip drum to the knee
    const thigh = mesh(lathe([[0.001, 0.02], [0.058, 0.012], [0.072, -0.06], [0.07, -0.2], [0.058, -0.32], [0.046, -0.37], [0.001, -0.38]]), M.shell, pitch);
    thigh.scale.set(1.05, 1, 0.92);
    const knee = node(pitch, [0, -DIM.L1, 0]);
    mesh(drum(0.056, 0.115), M.dark, knee);
    mesh(drum(0.04, 0.122), M.metal, knee);
    const kr = mesh(ringZ(0.057, 0.012), ringMat(), knee, [0, 0, s * 0.06]);
    rings.push({mesh: kr, key: 'knee', side});
    // shank: a slimmer shell with a calf
    mesh(lathe([[0.001, -0.02], [0.05, -0.04], [0.058, -0.11], [0.05, -0.24], [0.036, -0.35], [0.03, -0.38], [0.001, -0.385]]), M.shell, knee).scale.set(1.08, 1, 0.9);
    const ankle = node(knee, [0, -DIM.L2, 0]);
    mesh(drum(0.03, 0.07), M.dark, ankle);
    const aroll = node(ankle);
    mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.06, 20).rotateZ(Math.PI / 2), M.dark, aroll, [0, -0.012, 0]);
    // foot: rubber sole under a shell upper, the sole's centre ahead of the ankle
    mesh(rbox(DIM.footL, 0.022, DIM.footW, 0.01), M.rubber, aroll, [DIM.footFwd, -DIM.ankle + 0.011, 0]);
    mesh(rbox(DIM.footL - 0.02, 0.04, DIM.footW - 0.012, 0.018), M.shell, aroll, [DIM.footFwd + 0.005, -DIM.ankle + 0.042, 0]);
    mesh(rbox(0.07, 0.05, 0.07, 0.02), M.dark, aroll, [0.0, -DIM.ankle + 0.075, 0]);
    let inner = null;
    if (isHero) {
      // what the shells hide: the thigh and shank spars and the two ankle push rods, each from a drum at the knee
      inner = {};
      mesh(new THREE.CylinderGeometry(0.022, 0.026, DIM.L1 - 0.06, 18), hero.spar, pitch, [0.0, -DIM.L1 / 2, 0]);
      mesh(new THREE.CylinderGeometry(0.018, 0.022, DIM.L2 - 0.05, 18), hero.spar, knee, [-0.012, -DIM.L2 / 2, 0]);
      // ankle drive: two motors behind the knee push rods down to the foot's lever arms
      for (const dz of [-0.026, 0.026]) {
        mesh(drum(0.024, 0.026), hero.dark, knee, [-0.045, -0.06, dz]);
        const rod = mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 1, 10), hero.rod, knee);
        rod.userData = {dz};
        inner[dz < 0 ? 'rodA' : 'rodB'] = rod;
      }
      const ar = mesh(ringZ(0.031, 0.01), ringMat(), ankle, [0, 0, s * 0.037]);
      rings.push({mesh: ar, key: 'anklePitch', side});
      // motor windings in the drums: copper rings that show only through the x-ray
      for (const [parent, r, z] of [[pitch, 0.058, s * 0.052], [knee, 0.047, 0]]) mesh(drum(r, 0.03, 36), hero.copper, parent, [0, 0, z]);
    }
    return {yaw, roll, pitch, knee, ankle, aroll, inner, side};
  });

  // ------------------------------------------------------------ torso, head
  const waist = node(pelvis, [0, DIM.waist, 0]);
  mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 28), mats.dark, waist, [0, -0.045, 0]);
  const wr = mesh(new THREE.TorusGeometry(0.081, 0.006, 8, 48).rotateX(Math.PI / 2), ringMat(), waist, [0, -0.03, 0]);
  rings.push({mesh: wr, key: 'waist', side: -1});
  // chest: a tapered shell, narrower at the waist
  const chest = new RoundedBoxGeometry(0.23, 0.36, 0.38, 4, 0.06);
  {
    const p = chest.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = 0.8 + 0.2 * Math.min(1, Math.max(0, (y + 0.18) / 0.3));
      p.setZ(i, p.getZ(i) * k);
      p.setX(i, p.getX(i) * (0.92 + 0.08 * k) + (y > 0.05 ? 0.012 : 0));
    }
    chest.computeVertexNormals();
  }
  mesh(chest, mats.shell, waist, [0.005, 0.2, 0]);
  // the ID plate on the chest
  const plate = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#e9e8e4';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#2b2e33';
    g.font = '700 54px Inter, sans-serif';
    g.textAlign = 'center';
    g.fillText('ST-4', 128, 78);
    g.font = '600 15px "JetBrains Mono", monospace';
    g.fillText('017', 128, 108);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();
  mesh(new THREE.PlaneGeometry(0.11, 0.055), new THREE.MeshStandardMaterial({map: plate, roughness: 0.6, transparent: true}), waist, [0.128, 0.27, 0], [0, Math.PI / 2, 0]);
  mats.plate = waist.children[waist.children.length - 1].material;
  // battery pack on the back, with a 5-bar charge gauge
  mesh(rbox(0.085, 0.28, 0.25, 0.025), mats.dark, waist, [-0.135, 0.18, 0]);
  const bars = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({color: '#3a3e44', emissive: '#d9f0e6', emissiveIntensity: 0, roughness: 0.4});
    bars.push(mesh(new THREE.BoxGeometry(0.004, 0.03, 0.012), m, waist, [-0.179, 0.1 + i * 0.038, 0.09]));
  }
  // shoulders' yoke
  mesh(rbox(0.13, 0.07, 0.5, 0.03), mats.dark, waist, [-0.005, DIM.shY + 0.012, 0]);
  // neck and head
  mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.09, 20), mats.dark, waist, [0, DIM.neck - 0.035, 0]);
  const head = node(waist, [0, DIM.neck, 0]);
  mesh(rbox(0.17, 0.19, 0.17, 0.06), mats.shell, head, [0, 0.08, 0]);
  mesh(rbox(0.035, 0.1, 0.15, 0.02), mats.visor, head, [0.077, 0.085, 0]);
  mesh(rbox(0.006, 0.012, 0.11, 0.004), mats.glow, head, [0.095, 0.12, 0]);
  for (const dz of [-0.035, 0.035]) mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 16).rotateZ(Math.PI / 2), mats.metal, head, [0.095, 0.075, dz]);
  // the lidar puck
  mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.035, 28), mats.dark, head, [0, 0.19, 0]);
  mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 28), mats.visor, head, [0, 0.19, 0]);

  // ------------------------------------------------------------ arms
  const arms = [0, 1].map((side) => {
    const s = side === 0 ? -1 : 1;
    const roll = node(waist, [0, DIM.shY, s * DIM.shW]);
    mesh(drum(0.055, 0.08), mats.dark, roll, [0, 0, s * 0.01]);
    const sr = mesh(ringZ(0.056, 0.01), ringMat(), roll, [0, 0, s * 0.05]);
    rings.push({mesh: sr, key: 'shoulder', side});
    mesh(new THREE.SphereGeometry(0.062, 24, 16), mats.shell, roll, [0, 0.01, s * 0.02]).scale.set(1, 0.9, 0.85);
    const pitch = node(roll);
    mesh(new THREE.CapsuleGeometry(0.043, DIM.U - 0.1, 6, 20), mats.shell, pitch, [0, -DIM.U / 2, 0]);
    const elbow = node(pitch, [0, -DIM.U, 0]);
    mesh(drum(0.04, 0.085), mats.dark, elbow);
    const er = mesh(ringZ(0.041, 0.01), ringMat(), elbow, [0, 0, s * 0.045]);
    rings.push({mesh: er, key: 'elbow', side});
    mesh(new THREE.CapsuleGeometry(0.036, DIM.F - 0.09, 6, 20), mats.shell, elbow, [0, -DIM.F / 2, 0]);
    const wrist = node(elbow, [0, -DIM.F, 0]);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20), mats.dark, wrist, [0, -0.005, 0]);
    // gripper: a palm and two fingers that close across the handle (local x is up when the hand points forward)
    mesh(rbox(0.07, 0.05, 0.05, 0.012), mats.dark, wrist, [0, -0.04, 0]);
    const fingers = [-1, 1].map((k) => mesh(rbox(0.016, 0.06, 0.04, 0.006), mats.rubber, wrist, [k * 0.032, -DIM.hand + 0.008, 0]));
    return {roll, pitch, elbow, wrist, fingers};
  });
  shadowy(root);

  // ------------------------------------------------------------ per frame
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const update = (pose, T, ops = {}) => {
    const iso = ops.iso ?? 0;
    pelvis.position.set(pose.pel.x, pose.pel.y, pose.pel.z);
    pelvis.rotation.set(0, pose.psi, 0);
    for (const L of legs) {
      const q = pose.legs[L.side];
      L.yaw.rotation.set(0, q.hipYaw, 0);
      L.roll.rotation.set(q.hipRoll, 0, 0);
      L.pitch.rotation.set(0, 0, q.hipPitch);
      L.knee.rotation.set(0, 0, -q.knee);
      L.ankle.rotation.set(0, 0, q.anklePitch);
      L.aroll.rotation.set(q.ankleRoll, 0, 0);
    }
    waist.rotation.set(0, 0, -pose.lean);
    for (const [side, A] of arms.entries()) {
      const q = pose.arms[side];
      A.roll.rotation.set(q.roll, 0, 0);
      A.pitch.rotation.set(0, 0, q.pitch);
      A.elbow.rotation.set(0, 0, q.elbow);
      A.wrist.rotation.set(0, 0, q.wrist);
      A.fingers.forEach((f, i) => (f.position.x = (i ? 1 : -1) * (0.034 - 0.02 * q.grip)));
    }
    // the hero leg's ankle push rods: from the drums behind the knee to lever arms behind the ankle (in the knee's frame)
    const H = legs[1];
    if (H.inner) {
      const ap = pose.legs[1].anklePitch;
      const c = Math.cos(ap);
      const sn = Math.sin(ap);
      for (const key of ['rodA', 'rodB']) {
        const rod = H.inner[key];
        const dz = rod.userData.dz;
        tmpA.set(-0.045, -0.075, dz);
        // the lever arm turns with the ankle: a point 0.052 behind the ankle axis, in the knee's frame
        tmpB.set(-0.052 * c - 0.012 * sn, -DIM.L2 - 0.052 * sn + 0.012 * c, dz);
        const d = tmpB.clone().sub(tmpA);
        rod.position.copy(tmpA).addScaledVector(d, 0.5);
        rod.scale.set(1, d.length(), 1);
        rod.quaternion.setFromUnitVectors(Y, d.normalize());
      }
    }
    // ghosting: everything but the hero leg fades, the hero's shells turn to x-ray
    const ghost = 1 - 0.86 * iso;
    for (const k of ['shell', 'dark', 'metal', 'rubber', 'visor', 'glow', 'plate']) {
      mats[k].opacity = ghost;
      mats[k].depthWrite = ghost > 0.95;
    }
    hero.shell.opacity = 1 - 0.82 * iso;
    hero.shell.depthWrite = iso < 0.05;
    // torque rings: emissive with the joint's share of its rating
    if (T) {
      for (const r of rings) {
        const tq = r.key === 'waist' ? T.waist : r.key === 'shoulder' || r.key === 'elbow' ? T.arms[r.side][r.key] : T.legs[r.side][r.key];
        const load = Math.min(1, Math.abs(tq) / RATED[r.key]);
        r.mesh.material.emissiveIntensity = 0.12 + 1.6 * load;
        r.mesh.material.opacity = r.side === 1 && r.key !== 'shoulder' && r.key !== 'elbow' ? 1 : ghost;
        r.mesh.material.transparent = true;
      }
    }
    // the battery gauge
    const soc = ops.soc ?? 0.8;
    bars.forEach((b, i) => (b.material.emissiveIntensity = soc > (i + 0.5) / 5 ? 0.7 : 0.0));
  };
  // a world point on the robot by name, for the console's callouts and labels
  const P0 = new THREE.Vector3();
  const at = (key) => {
    root.updateMatrixWorld(true);
    const L = legs[1];
    const o = {
      hipYaw: [L.yaw, [0, DIM.hipDrop - 0.055, 0]],
      hipRoll: [L.roll, [-0.01, 0, 0]],
      hipPitch: [L.pitch, [0, 0, 0.09]],
      knee: [L.knee, [0, 0, 0.065]],
      anklePitch: [L.ankle, [0, 0, 0.04]],
      ankleRoll: [L.aroll, [0.05, -0.02, 0.03]],
      battery: [waist, [-0.18, 0.2, 0.06]],
      head: [head, [0.1, 0.1, 0]],
      grip: [arms[1].wrist, [0, -0.05, 0.03]],
      hip: [pelvis, [0, 0, 0]],
    }[key];
    return P0.set(...o[1]).applyMatrix4(o[0].matrixWorld).toArray();
  };
  return {group: root, update, mats, hero, at, legs, arms, pelvis, waist, rings};
}

// ------------------------------------------------------------ the tote: an open box with handle slots and its load
export function buildTote(P) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({color: P.tote, roughness: 0.62, metalness: 0});
  const dark = new THREE.MeshStandardMaterial({color: P.toteDark, roughness: 0.7});
  const {w, d, h} = TOTE;
  const t = 0.008;
  const box = (x, y, z, px, py, pz, mat = m) => {
    const b = new THREE.Mesh(rbox(x, y, z, 0.004), mat);
    b.position.set(px, py, pz);
    g.add(b);
    return b;
  };
  // local frame: x along the tote's depth (the robot's forward when held), z across its width, y up from the bottom
  box(d, t, w, 0, t / 2, 0);
  box(t, h, w, d / 2 - t / 2, h / 2, 0);
  box(t, h, w, -d / 2 + t / 2, h / 2, 0);
  box(d, h, t, 0, h / 2, w / 2 - t / 2);
  box(d, h, t, 0, h / 2, -w / 2 + t / 2);
  // stacking rim and the handle slots on the short ends
  box(d + 0.012, 0.014, w + 0.012, 0, h - 0.007, 0);
  for (const s of [-1, 1]) box(0.11, 0.026, 0.004, 0, h - TOTE.grip, s * (w / 2 + 0.001), dark);
  // contents: up to eight cartons, shown by the load
  const cartonMat = new THREE.MeshStandardMaterial({color: P.carton, roughness: 0.85});
  const cartons = [];
  const CW = [[-0.07, -0.1, 0.11, 0.09], [0.07, -0.1, 0.12, 0.08], [-0.07, 0.1, 0.1, 0.1], [0.07, 0.1, 0.11, 0.07], [-0.07, 0, 0.08, 0.05], [0.07, 0, 0.08, 0.06], [0, -0.1, 0.06, 0.05], [0, 0.1, 0.06, 0.05]];
  CW.forEach(([x, z, s, hh], i) => {
    const c = new THREE.Mesh(rbox(s, hh, s * 1.25, 0.004), cartonMat);
    c.position.set(x * 0.92, t + hh / 2 + (i >= 4 ? 0.07 : 0), z);
    c.rotation.y = ((i * 37) % 11) * 0.02 - 0.1;
    g.add(c);
    cartons.push(c);
  });
  g.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  const setLoad = (kg) => {
    const n = Math.max(0, Math.min(8, Math.round(kg / 2.5)));
    cartons.forEach((c, i) => (c.visible = i < n));
  };
  return {group: g, setLoad};
}
