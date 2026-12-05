"use client";
// Everything that moves by its own rules, read from the shared clock each frame: the carton walls receding in the
// containers, cartons on the extendable conveyors, totes to the mini-load, the ASRS cranes, the forklift, the AMRs,
// the pick lights, totes riding the sorter. Lines a shift has left idle freeze where they stopped.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { AMRS, amrRunning, cartonDrops, containerAt, craneAt, forkliftAt, linesRunning, type Mode, noseX, type Shift, TOTE_LINE } from "../sim/actors";
import { ASRS, CONTAINER, frac, HALL, IN_DOCKS, LINE_END_X, PUTWALL_X, SORTER, STATIONS } from "../sim/layout";
import { mats } from "./materials";
import { Plate } from "./workforce";

export type Clock = { t: number; speed: number; paused: boolean };
const unit = new THREE.BoxGeometry(1, 1, 1);
const O = new THREE.Object3D();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const NIGHT_T = 3600 * 3 + 41; // where idle lines froze
const lineTime = (clock: Clock, run: boolean) => (run ? clock.t : NIGHT_T);

function useInst(count: number, mat: THREE.Material, geo: THREE.BufferGeometry = unit) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const el = <instancedMesh ref={ref} args={[geo, mat, count]} castShadow receiveShadow frustumCulled={false} />;
  return [ref, el] as const;
}
const put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
  O.position.set(x, y, z);
  O.rotation.set(0, ry, 0);
  O.scale.set(sx, sy, sz);
  O.updateMatrix();
  m.setMatrixAt(i, O.matrix);
};

// ------------------------------------------------------------ inbound
const CTN = { x: 0.5, y: 0.42, z: 0.56 };
const SLOTS = (() => {
  const out: [number, number, number][] = [];
  const nx = Math.floor((CONTAINER.L - 0.3) / CTN.x);
  for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) out.push([i, j, k]);
  return out;
})();
function Inbound({ clock, mode, shift }: { clock: Clock; mode: Mode; shift: Shift }) {
  const M = mats();
  const [wallRef, wallEl] = useInst(SLOTS.length * IN_DOCKS.length, M.carton);
  const [lineRef, lineEl] = useInst(80, M.carton);
  const [noseRef, noseEl] = useInst(IN_DOCKS.length * 2, M.beltDark);
  const [toteRef, toteEl] = useInst(60, M.tote);
  const colors = useMemo(() => {
    const c = new THREE.Color();
    return SLOTS.map((_, i) => c.setHSL(0.085 + ((i * 37) % 7) * 0.004, 0.42, 0.5 + ((i * 13) % 5) * 0.02).clone());
  }, []);
  const colorsSet = useRef(false);
  useFrame(() => {
    const run = linesRunning(mode, shift);
    const t = lineTime(clock, run);
    const W = wallRef.current;
    const L = lineRef.current;
    const N = noseRef.current;
    const T = toteRef.current;
    if (!W || !L || !N || !T) return;
    let w = 0;
    let l = 0;
    IN_DOCKS.forEach((z, d) => {
      const { faceX } = containerAt(d, t);
      const back = HALL.x0 - 0.35 - CONTAINER.L + 0.15;
      SLOTS.forEach(([i, j, k], s) => {
        const x = back + (i + 0.5) * CTN.x;
        // cartons nearer the doors than the face are gone; the top row of the face goes first
        const gone = x > faceX - (k >= 4 ? 0.0 : CTN.x * 0.5);
        if (gone) W.setMatrixAt(w, HIDE);
        else put(W, w, x, 0.16 + (k + 0.5) * CTN.y, z - CONTAINER.W / 2 + (j + 0.5) * (CONTAINER.W / 4), CTN.x * 0.96, CTN.y * 0.95, CTN.z * 0.97);
        if (!colorsSet.current) W.setColorAt(w, colors[s]);
        w++;
      });
      // the extendable conveyor's nose follows the face into the container
      const nx = noseX(d, t);
      const x1 = HALL.x0 + 1.4;
      put(N, d * 2, (nx + x1) / 2, 0.72, z, x1 - nx, 0.1, 0.58);
      put(N, d * 2 + 1, nx + 0.2, 0.36, z, 0.25, 0.7, 0.5);
      // cartons riding the line to the decant table
      const v = 1.05;
      for (const [tp, x0] of cartonDrops(d, t, 20)) {
        const x = x0 + v * (t - tp);
        if (x > LINE_END_X - 0.3 || l >= 79) continue;
        put(L, l++, x, 0.99, z, 0.5, 0.4, 0.5, (tp * 7) % 0.3);
      }
      // the carton being decanted and totes leaving it
      put(L, l++, LINE_END_X + 0.3, 1.02, z - 0.1, 0.5, 0.4, 0.5, 0.2);
    });
    while (l < 80) L.setMatrixAt(l++, HIDE);
    let k = 0;
    IN_DOCKS.forEach((z, d) => {
      const span = TOTE_LINE.x1 - TOTE_LINE.x0;
      const n = Math.ceil(span / (TOTE_LINE.period * TOTE_LINE.speed)) + 1;
      for (let i = 0; i < n && k < 59; i++) {
        const s = frac((t + d * 2.1) / TOTE_LINE.period + i / n) * (n * TOTE_LINE.period * TOTE_LINE.speed);
        if (s > span) continue;
        put(T, k++, TOTE_LINE.x0 + s, 0.98, z, 0.55, 0.28, 0.4);
      }
      put(T, k++, LINE_END_X + 0.75, 0.97, z + 0.3, 0.55, 0.28, 0.4);
    });
    while (k < 60) T.setMatrixAt(k++, HIDE);
    for (const m of [W, L, N, T]) m.instanceMatrix.needsUpdate = true;
    if (!colorsSet.current && W.instanceColor) {
      W.instanceColor.needsUpdate = true;
      colorsSet.current = true;
    }
  });
  return (
    <group>
      {wallEl}
      {lineEl}
      {noseEl}
      {toteEl}
    </group>
  );
}

// ------------------------------------------------------------ pallet ASRS cranes and the forklift
function Cranes({ clock }: { clock: Clock }) {
  const M = mats();
  const masts = useRef<(THREE.Group | null)[]>([]);
  const carts = useRef<(THREE.Group | null)[]>([]);
  const H = ASRS.levels * ASRS.levelH + 0.4;
  useFrame(() => {
    ASRS.aisles.forEach((_, a) => {
      const c = craneAt(a, clock.t);
      masts.current[a]?.position.setX(c.x);
      carts.current[a]?.position.setY(c.y);
    });
  });
  return (
    <group>
      {ASRS.aisles.map((z, a) => (
        <group key={z} ref={(g) => void (masts.current[a] = g)} position={[0, 0, z]}>
          <mesh position={[0, H / 2, 0]} material={M.rackOrange} castShadow>
            <boxGeometry args={[0.32, H, 0.42]} />
          </mesh>
          <mesh position={[0, 0.25, 0]} material={M.dark} castShadow>
            <boxGeometry args={[1.6, 0.5, 0.5]} />
          </mesh>
          <group ref={(g) => void (carts.current[a] = g)}>
            <mesh position={[0.5, 0, 0]} material={M.frame} castShadow>
              <boxGeometry args={[0.8, 0.18, 1.1]} />
            </mesh>
            <mesh position={[0.5, 0.55, 0]} material={M.wrap} castShadow>
              <boxGeometry args={[1.0, 0.85, 0.9]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
function Forklift({ clock, mode, shift, labels }: { clock: Clock; mode: Mode; shift: Shift; labels: boolean }) {
  const M = mats();
  const geek = mode === "geekplus";
  const g = useRef<THREE.Group>(null);
  const load = useRef<THREE.Group>(null);
  const forks = useRef<THREE.Group>(null);
  const psi = useRef(0);
  useFrame((_, dt) => {
    const run = shift === "day" || geek;
    const s = forkliftAt(run ? clock.t : NIGHT_T);
    if (!g.current) return;
    g.current.position.set(s.x, 0, s.z);
    let d = s.psi - psi.current;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    psi.current += d * (1 - Math.exp(-dt / 0.25));
    g.current.rotation.y = psi.current;
    if (load.current) load.current.visible = s.hold !== null;
    if (forks.current) forks.current.position.y = s.act === "lift" ? 0.35 + 0.25 * Math.sin(clock.t * 2) : s.hold ? 0.3 : 0.12;
  });
  return (
    <group ref={g}>
      <mesh position={[-0.1, 0.55, 0]} material={geek ? M.geekNavy : M.forklift} castShadow>
        <boxGeometry args={[1.9, 0.8, 1.15]} />
      </mesh>
      <mesh position={[-0.75, 0.75, 0]} material={geek ? M.geekBlue : M.dark} castShadow>
        <boxGeometry args={[0.6, 0.8, 1.1]} />
      </mesh>
      <mesh position={[0.1, 1.55, 0]} material={M.frame} castShadow>
        <boxGeometry args={[1.1, 0.06, 1.1]} />
      </mesh>
      {[-0.5, 0.5].map((dz) => (
        <mesh key={dz} position={[0.6, 1.1, dz]} material={M.frame} castShadow>
          <boxGeometry args={[0.06, 1.0, 0.06]} />
        </mesh>
      ))}
      {geek ? (
        /* Geek+ F-Series autonomous LiDAR mast & safety light strips (no human driver) */
        <group>
          <mesh position={[-0.1, 1.12, 0]} material={M.geekShell} castShadow>
            <boxGeometry args={[0.65, 0.36, 0.72]} />
          </mesh>
          <mesh position={[0.1, 1.66, 0]} material={M.dark}>
            <cylinderGeometry args={[0.11, 0.13, 0.16, 20]} />
          </mesh>
          <mesh position={[0.1, 1.76, 0]} material={M.geekCyan}>
            <cylinderGeometry args={[0.11, 0.11, 0.05, 20]} />
          </mesh>
          <mesh position={[-1.06, 0.42, 0]} material={M.geekCyan}>
            <boxGeometry args={[0.03, 0.06, 0.96]} />
          </mesh>
          {labels ? (
            <group position={[0, 2.35, 0]}>
              <Plate text="Geek+ F-Series · Autonomous Forklift" robot geek />
            </group>
          ) : null}
        </group>
      ) : (
        /* driver: a person in hi-vis */
        <group>
          <mesh position={[-0.1, 1.2, 0]} material={M.forklift}>
            <capsuleGeometry args={[0.18, 0.3, 4, 10]} />
          </mesh>
          <mesh position={[-0.1, 1.6, 0]}>
            <sphereGeometry args={[0.13, 14, 10]} />
            <meshStandardMaterial color="#b7794e" roughness={0.6} />
          </mesh>
        </group>
      )}
      <mesh position={[1.05, 1.2, 0]} material={M.dark} castShadow>
        <boxGeometry args={[0.12, 2.3, 0.9]} />
      </mesh>
      <group ref={forks}>
        {[-0.3, 0.3].map((dz) => (
          <mesh key={dz} position={[1.65, 0, dz]} material={M.steel} castShadow>
            <boxGeometry args={[1.1, 0.05, 0.12]} />
          </mesh>
        ))}
        <group ref={load} position={[1.7, 0, 0]}>
          <mesh position={[0, 0.1, 0]} material={M.pallet} castShadow>
            <boxGeometry args={[1.2, 0.15, 1.0]} />
          </mesh>
          <mesh position={[0, 0.72, 0]} material={M.wrap} castShadow>
            <boxGeometry args={[1.15, 1.1, 0.95]} />
          </mesh>
        </group>
      </group>
      {[-0.6, 0.6].map((dx) =>
        [-0.55, 0.55].map((dz) => (
          <mesh key={`${dx}${dz}`} position={[dx, 0.22, dz]} rotation={[Math.PI / 2, 0, 0]} material={M.tyre}>
            <cylinderGeometry args={[0.22, 0.22, 0.18, 14]} />
          </mesh>
        )),
      )}
    </group>
  );
}

// ------------------------------------------------------------ AMR mini-load robots (Geek+ RS8 RoboShuttle in geekplus mode)
function Amrs({ clock, mode, shift, labels }: { clock: Clock; mode: Mode; shift: Shift; labels: boolean }) {
  const M = mats();
  const geek = mode === "geekplus";
  const refs = useRef<(THREE.Group | null)[]>([]);
  const lifts = useRef<(THREE.Group | null)[]>([]);
  const yaws = useRef<number[]>(AMRS.map(() => 0));
  useFrame((_, dt) => {
    const run = amrRunning(mode, shift);
    const t = run ? clock.t * (geek ? 1.25 : 1) : NIGHT_T;
    AMRS.forEach((f, i) => {
      const s = f(t);
      const g = refs.current[i];
      if (!g) return;
      g.position.set(s.x, 0, s.z);
      let d = s.psi - yaws.current[i];
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      yaws.current[i] += d * (1 - Math.exp(-dt / 0.2));
      g.rotation.y = yaws.current[i];
      const L = lifts.current[i];
      if (L) L.position.y = s.act === "lift" ? 0.5 + 2.4 * (0.5 - 0.5 * Math.cos(t * 1.9)) : 0.55;
    });
  });
  return (
    <group>
      {AMRS.map((_, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          <mesh position={[0, 0.18, 0]} material={geek ? M.geekNavy : M.amr} castShadow receiveShadow>
            <boxGeometry args={[0.95, 0.3, 0.7]} />
          </mesh>
          <mesh position={[0, 0.05, 0]} material={M.dark}>
            <boxGeometry args={[0.98, 0.1, 0.72]} />
          </mesh>
          {[-0.3, 0.3].map((dz) => (
            <mesh key={dz} position={[-0.35, 1.9, dz]} material={geek ? M.geekBlue : M.frame} castShadow>
              <boxGeometry args={[0.06, 3.5, 0.06]} />
            </mesh>
          ))}
          {/* on-board tote shelves and the lifting tray */}
          {[0.9, 1.35, 1.8].map((y) => (
            <mesh key={y} position={[-0.1, y, 0]} material={M.tote} castShadow>
              <boxGeometry args={[0.42, 0.26, 0.55]} />
            </mesh>
          ))}
          <group ref={(g) => void (lifts.current[i] = g)}>
            <mesh position={[0.15, 0, 0]} material={M.frame}>
              <boxGeometry args={[0.55, 0.05, 0.6]} />
            </mesh>
            <mesh position={[0.15, 0.16, 0]} material={M.tote} castShadow>
              <boxGeometry args={[0.5, 0.28, 0.55]} />
            </mesh>
          </group>
          <mesh position={[0.48, 0.24, 0]} material={geek ? M.geekCyan : M.lightOn}>
            <boxGeometry args={[0.02, 0.05, 0.4]} />
          </mesh>
          {geek && labels && i % 4 === 0 ? (
            <group position={[0, 3.85, 0]}>
              <Plate text="Geek+ RS8 · RoboShuttle" robot geek />
            </group>
          ) : null}
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ pick lights and the sorter's totes
function PickLights({ clock, mode, shift }: { clock: Clock; mode: Mode; shift: Shift }) {
  const M = mats();
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const run = linesRunning(mode, shift);
    STATIONS.forEach((_, s) => {
      const lit = run ? Math.floor((clock.t + s * 0.9) / 3.6 + s * 5) % 12 : -1;
      for (let c = 0; c < 12; c++) {
        const m = refs.current[s * 12 + c];
        if (m) m.material = c === lit ? M.lightOn : M.lightOff;
      }
    });
  });
  return (
    <group>
      {STATIONS.flatMap((z, s) =>
        Array.from({ length: 12 }, (_, i) => {
          const c = i % 4;
          const r = Math.floor(i / 4);
          return (
            <mesh key={`${s}-${i}`} ref={(m) => void (refs.current[s * 12 + i] = m)} position={[PUTWALL_X - 0.3, 0.7 + r * 0.55, z - 0.84 + c * 0.56]} material={M.lightOff}>
              <boxGeometry args={[0.04, 0.06, 0.18]} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}
function SorterTotes({ clock, mode, shift }: { clock: Clock; mode: Mode; shift: Shift }) {
  const M = mats();
  const N = 30;
  const [ref, el] = useInst(N + STATIONS.length * 4, M.storeTote);
  const { x0, x1, z0, z1 } = SORTER;
  const per = 2 * (x1 - x0) + 2 * (z1 - z0);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = lineTime(clock, linesRunning(mode, shift));
    for (let i = 0; i < N; i++) {
      let s = frac(t * 0.022 + i / N) * per;
      let x;
      let z;
      if (s < x1 - x0) {
        x = x0 + s;
        z = z1;
      } else if ((s -= x1 - x0) < z1 - z0) {
        x = x1;
        z = z1 - s;
      } else if ((s -= z1 - z0) < x1 - x0) {
        x = x1 - s;
        z = z0;
      } else {
        s -= x1 - x0;
        x = x0;
        z = z0 + s;
      }
      put(m, i, x, 1.03, z, 0.42, 0.26, 0.5);
    }
    // order totes on the station outfeeds
    let k = N;
    STATIONS.forEach((z, s) => {
      for (let j = 0; j < 4; j++) {
        const u = frac(t * 0.12 + j / 4 + s * 0.3);
        put(m, k++, PUTWALL_X + 0.6 + u * (x0 - PUTWALL_X - 0.9), 0.98, z + 1.5, 0.42, 0.26, 0.42);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return el;
}

export function Machines({ clock, mode, shift, labels = true }: { clock: Clock; mode: Mode; shift: Shift; labels?: boolean }) {
  return (
    <group>
      <Inbound clock={clock} mode={mode} shift={shift} />
      <Cranes clock={clock} />
      <Forklift clock={clock} mode={mode} shift={shift} labels={labels} />
      <Amrs clock={clock} mode={mode} shift={shift} labels={labels} />
      <PickLights clock={clock} mode={mode} shift={shift} />
      <SorterTotes clock={clock} mode={mode} shift={shift} />
    </group>
  );
}
