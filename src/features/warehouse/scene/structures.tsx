"use client";
// The building and everything bolted to the floor: hall, docks and containers, the pallet ASRS and the AMR mini-load
// racking, pick-to-light stations, the sorter and chutes, store lorries, the control room and the robot chargers.
import { Text, useGLTF } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  ASRS,
  CAGE_X,
  CHARGERS,
  CHUTES,
  CONTAINER,
  CONTROL_ROOM,
  HALL,
  IN_DOCKS,
  LINE_END_X,
  LORRY,
  MINI_INFEED_X,
  MINILOAD,
  OUT_DOCKS,
  PALLET_DOCK_Z,
  PUTWALL_X,
  SORTER,
  STATION_X,
  STATIONS,
} from "../sim/layout";
import type { Mode } from "../sim/actors";
import { mats } from "./materials";

type P3 = [number, number, number];
export function Box({ size, pos, mat, rot, cast = true }: { size: P3; pos: P3; mat: THREE.Material; rot?: P3; cast?: boolean }) {
  return (
    <mesh position={pos} rotation={rot} material={mat} castShadow={cast} receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
}

/** One instanced mesh from a list of matrices (position, optional scale, optional rotation y). */
export function Instances({ geo, mat, items, colors, cast = true }: { geo: THREE.BufferGeometry; mat: THREE.Material; items: { p: P3; s?: P3; ry?: number; rz?: number }[]; colors?: string[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.rotation.set(0, it.ry ?? 0, it.rz ?? 0);
      o.scale.set(...(it.s ?? [1, 1, 1]));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (colors) m.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items, colors]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, items.length)]} castShadow={cast} receiveShadow />;
}
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const rand = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

// ------------------------------------------------------------ hall
function Hall({ night, geek }: { night: boolean; geek: boolean }) {
  const M = mats();
  const W = HALL.x1 - HALL.x0;
  const D = HALL.z1 - HALL.z0;
  // the west wall with door openings for the three container doors and the pallet door
  const westSegs = useMemo(() => {
    const doors = [...IN_DOCKS, PALLET_DOCK_Z].sort((a, b) => a - b);
    const segs: [number, number][] = [];
    let z = HALL.z0;
    for (const dz of doors) {
      segs.push([z, dz - 1.75]);
      z = dz + 1.75;
    }
    segs.push([z, HALL.z1]);
    return { segs, doors };
  }, []);
  const eastSegs = useMemo(() => {
    const segs: [number, number][] = [];
    let z = HALL.z0;
    for (const dz of OUT_DOCKS) {
      segs.push([z, dz - 1.6]);
      z = dz + 1.6;
    }
    segs.push([z, HALL.z1]);
    return segs;
  }, []);
  const lamps = useMemo(() => {
    const out: { p: P3; s: P3 }[] = [];
    for (let x = -30; x <= 30; x += 6) for (let z = -16; z <= 16; z += 8) out.push({ p: [x, 10.6, z], s: [2.4, 0.08, 0.35] });
    return out;
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={M.yard} receiveShadow>
        <planeGeometry args={[200, 140]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={M.floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* the back (south) wall full height, the front (north) wall cut low so the cameras see in */}
      <Box size={[W, HALL.h, 0.3]} pos={[0, HALL.h / 2, HALL.z0 - 0.15]} mat={M.wall} />
      <Box size={[W, 1.1, 0.3]} pos={[0, 0.55, HALL.z1 + 0.15]} mat={M.wallDark} />
      {westSegs.segs.map(([a, b], i) => (
        <Box key={i} size={[0.3, HALL.h, b - a]} pos={[HALL.x0 - 0.15, HALL.h / 2, (a + b) / 2]} mat={M.wall} />
      ))}
      {westSegs.doors.map((z) => (
        <group key={z}>
          <Box size={[0.3, HALL.h - 4, 3.5]} pos={[HALL.x0 - 0.15, 4 + (HALL.h - 4) / 2, z]} mat={M.wall} />
          <Box size={[0.5, 0.5, 3.6]} pos={[HALL.x0 - 0.3, 3.8, z]} mat={M.dark} />
          <Box size={[0.4, 3.6, 0.25]} pos={[HALL.x0 - 0.35, 1.8, z - 1.75]} mat={M.dark} />
          <Box size={[0.4, 3.6, 0.25]} pos={[HALL.x0 - 0.35, 1.8, z + 1.75]} mat={M.dark} />
          {/* hazard stripe on the dock edge */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[HALL.x0 + 0.6, 0.012, z]} material={M.lineYellow}>
            <planeGeometry args={[0.18, 3.2]} />
          </mesh>
        </group>
      ))}
      {eastSegs.map(([a, b], i) => (
        <Box key={i} size={[0.3, 1.1, b - a]} pos={[HALL.x1 + 0.15, 0.55, (a + b) / 2]} mat={M.wallDark} />
      ))}
      {/* columns along the back wall; the open front has none so the cameras see in */}
      {[-24, -12, 0, 12, 24].flatMap((x) => [HALL.z0 + 0.4].map((z) => <Box key={`${x}${z}`} size={[0.4, HALL.h, 0.4]} pos={[x, HALL.h / 2, z]} mat={M.steel} />))}
      <Instances geo={unitBox} mat={night ? M.lamp : M.wallDark} items={lamps} cast={false} />
      <FloorMarks geek={geek} />
    </group>
  );
}

function FloorMarks({ geek }: { geek: boolean }) {
  const M = mats();
  const lines: { p: P3; s: P3 }[] = [];
  const line = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    lines.push({ p: [(x0 + x1) / 2, 0.011, (z0 + z1) / 2], s: x0 === x1 ? [0.12, 0.002, L] : [L, 0.002, 0.12] });
  };
  // the main cross aisle and zone borders, painted safety yellow
  line(-35, -7.8, 35, -7.8);
  line(-35, -9.2, 35, -9.2);
  line(-22.8, 21, -22.8, -7.2);
  line(-12.9, 21, -12.9, -7.2);
  line(10.0, 21, 10.0, -7.2);
  line(16.6, 21, 16.6, -7.2);
  line(27.6, 21, 27.6, -7.2);
  const labels: [string, number, number][] = [
    ["INBOUND", -29.5, 20.6],
    ["DECANT", -18, 20.6],
    [geek ? "GEEK+ ROBOSHUTTLE" : "AMR MINI-LOAD", -1, 20.8],
    ["PALLET ASRS", -1, -8.5],
    ["PICK", 13.3, 20.6],
    ["SORT", 22.5, 20.6],
    ["OUTBOUND", 31.8, 20.6],
  ];
  return (
    <group>
      <Instances geo={unitBox} mat={M.lineYellow} items={lines} cast={false} />
      {labels.map(([t, x, z]) => (
        <Text key={t} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.62} color="#4a4f57" anchorX="center" anchorY="middle" letterSpacing={0.12}>
          {t}
        </Text>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ containers and prime movers outside the west doors
const CONTAINER_COLS = ["#94402f", "#2e5e8c", "#3f6b52"];
function Containers() {
  const M = mats();
  const shells = useMemo(() => CONTAINER_COLS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3 })), []);
  const { L, W, H } = CONTAINER;
  return (
    <group>
      {IN_DOCKS.map((z, d) => {
        const x0 = HALL.x0 - 0.35;
        const cx = x0 - L / 2;
        const m = shells[d];
        return (
          <group key={z}>
            <Box size={[L, 0.08, W + 0.1]} pos={[cx, 0.12, z]} mat={M.frame} />
            <Box size={[L, 0.06, W + 0.1]} pos={[cx, H + 0.2, z]} mat={m} />
            <Box size={[L, H + 0.1, 0.06]} pos={[cx, H / 2 + 0.15, z - W / 2 - 0.05]} mat={m} />
            <Box size={[L, H + 0.1, 0.06]} pos={[cx, H / 2 + 0.15, z + W / 2 + 0.05]} mat={m} />
            <Box size={[0.06, H + 0.1, W + 0.1]} pos={[x0 - L, H / 2 + 0.15, z]} mat={m} />
            {/* opened doors swung back against the dock wall */}
            <Box size={[0.05, H, W / 2]} pos={[x0 - 0.1, H / 2 + 0.15, z - W / 2 - W / 4 - 0.1]} mat={m} rot={[0, 0.25, 0]} />
            <Box size={[0.05, H, W / 2]} pos={[x0 - 0.1, H / 2 + 0.15, z + W / 2 + W / 4 + 0.1]} mat={m} rot={[0, -0.25, 0]} />
            {/* prime mover */}
            <Box size={[2.6, 2.6, 2.4]} pos={[x0 - L - 1.7, 1.6, z]} mat={M.lorryCab} />
            <Box size={[0.08, 1.0, 2.0]} pos={[x0 - L - 3.02, 2.2, z]} mat={M.glass} cast={false} />
            {[-1, 1].map((s) => (
              <mesh key={s} position={[x0 - L - 1.6, 0.5, z + s * 1.15]} rotation={[Math.PI / 2, 0, 0]} material={M.tyre} castShadow>
                <cylinderGeometry args={[0.5, 0.5, 0.3, 18]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* the pallet door's box trailer, palletised loads stacked inside */}
      <Box size={[13.6, 2.8, 2.5]} pos={[HALL.x0 - 0.35 - 6.8, 1.6, PALLET_DOCK_Z]} mat={M.lorryBox} />
    </group>
  );
}

// ------------------------------------------------------------ inbound conveyors, decant tables, tote lines
function InboundLines() {
  const M = mats();
  return (
    <group>
      {IN_DOCKS.map((z) => (
        <group key={z}>
          {/* the fixed part of the extendable conveyor, from the door to the decant table */}
          <Box size={[LINE_END_X - (HALL.x0 + 1.4), 0.12, 0.62]} pos={[(LINE_END_X + HALL.x0 + 1.4) / 2, 0.74, z]} mat={M.beltDark} />
          {Array.from({ length: 6 }, (_, i) => (
            <Box key={i} size={[0.08, 0.7, 0.5]} pos={[HALL.x0 + 2 + i * 2.4, 0.35, z]} mat={M.frame} />
          ))}
          {/* decant table and the tote line to the mini-load infeed */}
          <Box size={[1.5, 0.82, 1.0]} pos={[LINE_END_X + 0.55, 0.41, z]} mat={M.steel} />
          <Box size={[MINI_INFEED_X - (LINE_END_X + 1.4), 0.1, 0.5]} pos={[(MINI_INFEED_X + LINE_END_X + 1.4) / 2, 0.78, z]} mat={M.beltDark} />
          {Array.from({ length: 3 }, (_, i) => (
            <Box key={i} size={[0.08, 0.74, 0.42]} pos={[LINE_END_X + 2.4 + i * 2.6, 0.37, z]} mat={M.frame} />
          ))}
          <Box size={[0.9, 1.6, 0.9]} pos={[MINI_INFEED_X + 0.3, 0.8, z]} mat={M.frame} />
          <Box size={[0.95, 0.06, 0.95]} pos={[MINI_INFEED_X + 0.3, 1.62, z]} mat={M.lightOn} cast={false} />
        </group>
      ))}
      {/* pallets waiting at the pallet door */}
      {[0, 1, 2].map((i) => (
        <group key={i} position={[-31 + i * 1.5, 0, PALLET_DOCK_Z + 2.0]}>
          <Box size={[1.2, 0.15, 1.0]} pos={[0, 0.075, 0]} mat={M.pallet} />
          <Box size={[1.15, 1.1, 0.95]} pos={[0, 0.7, 0]} mat={M.wrap} />
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ pallet ASRS
function PalletRacks() {
  const M = mats();
  const data = useMemo(() => {
    const uprights: { p: P3; s: P3 }[] = [];
    const beams: { p: P3; s: P3 }[] = [];
    const loads: { p: P3; s: P3 }[] = [];
    const cols: string[] = [];
    const r = rand(7);
    const H = ASRS.levels * ASRS.levelH;
    const bays = Math.floor((ASRS.x1 - ASRS.x0) / ASRS.bay);
    for (const z of ASRS.rackZ) {
      for (let b = 0; b <= bays; b++) {
        const x = ASRS.x0 + b * ASRS.bay;
        for (const dz of [-0.5, 0.5]) uprights.push({ p: [x, H / 2, z + dz], s: [0.09, H, 0.09] });
      }
      for (let l = 1; l <= ASRS.levels; l++) {
        const y = l * ASRS.levelH - 0.08;
        for (const dz of [-0.5, 0.5]) beams.push({ p: [(ASRS.x0 + ASRS.x1) / 2, y, z + dz], s: [ASRS.x1 - ASRS.x0, 0.1, 0.06] });
      }
      for (let b = 0; b < bays; b++)
        for (let l = 0; l < ASRS.levels; l++) {
          if (r() < 0.18) continue;
          const h = 0.7 + r() * 0.35;
          loads.push({ p: [ASRS.x0 + (b + 0.5) * ASRS.bay, l * ASRS.levelH + h / 2 + 0.17, z], s: [1.1, h, 0.92] });
          cols.push(["#e9ebee", "#d8dde4", "#c9a777", "#b9c7d6", "#e3d6b8"][Math.floor(r() * 5)]);
        }
    }
    return { uprights, beams, loads, cols };
  }, []);
  const loadMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55 }), []);
  return (
    <group>
      <Instances geo={unitBox} mat={mats().rackBlue} items={data.uprights} />
      <Instances geo={unitBox} mat={M.rackOrange} items={data.beams} />
      <Instances geo={unitBox} mat={loadMat} items={data.loads} colors={data.cols} />
      {ASRS.aisles.map((z) => (
        <group key={z}>
          <Box size={[ASRS.x1 - ASRS.x0 + 1.5, 0.08, 0.3]} pos={[(ASRS.x0 + ASRS.x1) / 2, 0.04, z]} mat={M.steel} />
          <Box size={[ASRS.x1 - ASRS.x0 + 1.5, 0.12, 0.2]} pos={[(ASRS.x0 + ASRS.x1) / 2, ASRS.levels * ASRS.levelH + 0.4, z]} mat={M.steel} />
          <Box size={[1.6, 0.6, 1.1]} pos={[ASRS.x0 - 1.4, 0.3, z]} mat={M.frame} />
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ AMR mini-load shelving
function MiniLoadRacks() {
  const M = mats();
  const data = useMemo(() => {
    const posts: { p: P3; s: P3 }[] = [];
    const shelves: { p: P3; s: P3 }[] = [];
    const totes: { p: P3; s: P3 }[] = [];
    const cols: string[] = [];
    const r = rand(19);
    const H = MINILOAD.levels * MINILOAD.levelH;
    const bays = Math.floor((MINILOAD.x1 - MINILOAD.x0) / MINILOAD.bay);
    for (const z of MINILOAD.rows) {
      for (let b = 0; b <= bays; b += 2) for (const dz of [-0.3, 0.3]) posts.push({ p: [MINILOAD.x0 + b * MINILOAD.bay, H / 2, z + dz], s: [0.05, H, 0.05] });
      for (let l = 0; l < MINILOAD.levels; l++) shelves.push({ p: [(MINILOAD.x0 + MINILOAD.x1) / 2, 0.25 + l * MINILOAD.levelH, z], s: [MINILOAD.x1 - MINILOAD.x0, 0.03, 0.66] });
      for (let b = 0; b < bays; b++)
        for (let l = 0; l < MINILOAD.levels; l++) {
          if (r() < 0.12) continue;
          totes.push({ p: [MINILOAD.x0 + (b + 0.5) * MINILOAD.bay, 0.25 + l * MINILOAD.levelH + 0.15, z], s: [0.55, 0.28, 0.58] });
          cols.push(r() < 0.85 ? "#3c6e9f" : "#6a737d");
        }
    }
    return { posts, shelves, totes, cols };
  }, []);
  const toteMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }), []);
  return (
    <group>
      <Instances geo={unitBox} mat={M.steel} items={data.posts} />
      <Instances geo={unitBox} mat={M.frame} items={data.shelves} />
      <Instances geo={unitBox} mat={toteMat} items={data.totes} colors={data.cols} />
    </group>
  );
}

// ------------------------------------------------------------ pick-to-light stations
function Stations() {
  const M = mats();
  return (
    <group>
      {STATIONS.map((z) => (
        <group key={z}>
          {/* the AMR port and the operator's platform */}
          <Box size={[0.9, 0.9, 1.3]} pos={[STATION_X - 0.45, 0.45, z]} mat={M.frame} />
          <Box size={[1.6, 0.05, 2.2]} pos={[STATION_X + 0.95, 0.025, z]} mat={M.dark} />
          {/* put wall: four columns of store totes, three high */}
          <Box size={[0.5, 2.0, 2.4]} pos={[PUTWALL_X + 0.15, 1.0, z]} mat={M.steel} />
          {Array.from({ length: 12 }, (_, i) => {
            const c = i % 4;
            const r = Math.floor(i / 4);
            return <Box key={i} size={[0.42, 0.26, 0.5]} pos={[PUTWALL_X - 0.05, 0.5 + r * 0.55, z - 0.84 + c * 0.56]} mat={M.storeTote} />;
          })}
          {/* outfeed to the sorter */}
          <Box size={[SORTER.x0 - (PUTWALL_X + 0.4), 0.1, 0.5]} pos={[(SORTER.x0 + PUTWALL_X + 0.4) / 2, 0.78, z + 1.5]} mat={M.beltDark} />
          <Box size={[0.08, 0.74, 0.42]} pos={[16.8, 0.37, z + 1.5]} mat={M.frame} />
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ sorter loop and chutes
function Sorter() {
  const M = mats();
  const { x0, x1, z0, z1 } = SORTER;
  return (
    <group>
      <Box size={[x1 - x0, 0.12, 0.7]} pos={[(x0 + x1) / 2, 0.82, z0]} mat={M.beltDark} />
      <Box size={[x1 - x0, 0.12, 0.7]} pos={[(x0 + x1) / 2, 0.82, z1]} mat={M.beltDark} />
      <Box size={[0.7, 0.12, z1 - z0]} pos={[x0, 0.82, (z0 + z1) / 2]} mat={M.beltDark} />
      <Box size={[0.7, 0.12, z1 - z0]} pos={[x1, 0.82, (z0 + z1) / 2]} mat={M.beltDark} />
      {Array.from({ length: 9 }, (_, i) => [x0, x1].map((x) => <Box key={`${i}${x}`} size={[0.5, 0.78, 0.08]} pos={[x, 0.39, z0 + 1 + i * 2.4]} mat={M.frame} />))}
      {/* the sorter's scanner arch */}
      <Box size={[0.12, 1.8, 1.2]} pos={[x0 + 2, 1.2, z1 - 0.6]} mat={M.frame} />
      <Box size={[0.12, 1.8, 1.2]} pos={[x0 + 2.5, 1.2, z1 - 0.6]} mat={M.frame} />
      <Box size={[0.7, 0.12, 1.2]} pos={[x0 + 2.25, 2.1, z1 - 0.6]} mat={M.screen} />
      {CHUTES.map((z) => (
        <group key={z}>
          <Box size={[CAGE_X - x1 - 0.5, 0.06, 0.8]} pos={[(x1 + CAGE_X) / 2 - 0.1, 0.92, z]} mat={M.roller} rot={[0, 0, -0.12]} />
          <Box size={[0.3, 0.9, 0.08]} pos={[CAGE_X - 0.7, 0.45, z - 0.45]} mat={M.frame} />
          <Box size={[0.3, 0.9, 0.08]} pos={[CAGE_X - 0.7, 0.45, z + 0.45]} mat={M.frame} />
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ store lorries at the east doors
function Lorries() {
  const M = mats();
  return (
    <group>
      {OUT_DOCKS.map((z) => {
        const x0 = HALL.x1 + 0.4;
        return (
          <group key={z}>
            {/* a low-deck box body level with the dock, so cages roll straight in */}
            <Box size={[LORRY.L, 0.1, LORRY.W]} pos={[x0 + LORRY.L / 2, 0.06, z]} mat={M.frame} />
            <Box size={[LORRY.L, LORRY.H, 0.05]} pos={[x0 + LORRY.L / 2, 0.12 + LORRY.H / 2, z - LORRY.W / 2]} mat={M.lorryBox} />
            <Box size={[LORRY.L, LORRY.H, 0.05]} pos={[x0 + LORRY.L / 2, 0.12 + LORRY.H / 2, z + LORRY.W / 2]} mat={M.lorryBox} />
            <Box size={[LORRY.L, 0.05, LORRY.W]} pos={[x0 + LORRY.L / 2, 0.12 + LORRY.H, z]} mat={M.lorryBox} />
            <Box size={[0.05, LORRY.H, LORRY.W]} pos={[x0 + LORRY.L, 0.12 + LORRY.H / 2, z]} mat={M.lorryBox} />
            <Box size={[2.0, 2.4, 2.3]} pos={[x0 + LORRY.L + 1.1, 1.5, z]} mat={M.lorryCab} />
            <Box size={[0.06, 0.9, 2.0]} pos={[x0 + LORRY.L + 2.12, 2.1, z]} mat={M.glass} cast={false} />
            <Box size={[0.9, 0.04, 2.0]} pos={[HALL.x1 + 0.1, 0.03, z]} mat={M.steel} />
            {[-1, 1].map((s) => (
              <mesh key={s} position={[x0 + LORRY.L + 1.2, 0.48, z + s * 1.1]} rotation={[Math.PI / 2, 0, 0]} material={M.tyre} castShadow>
                <cylinderGeometry args={[0.48, 0.48, 0.3, 18]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

// ------------------------------------------------------------ control room (Hermes3D's office furniture) and chargers
function Furniture({ url, pos, rotY = 0, width }: { url: string; pos: P3; rotY?: number; width: number }) {
  const { scene } = useGLTF(url);
  const obj = useMemo(() => {
    const o = scene.clone(true);
    const b = new THREE.Box3().setFromObject(o);
    const s = width / Math.max(1e-3, b.max.x - b.min.x);
    o.scale.setScalar(s);
    o.position.y = -b.min.y * s;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return o;
  }, [scene, width]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <primitive object={obj} />
    </group>
  );
}
const FURN = "/office-assets/models/furniture";
function ControlRoom() {
  const M = mats();
  const { x, z, w, d } = CONTROL_ROOM;
  return (
    <group>
      <Box size={[w, 0.05, d]} pos={[x, 0.025, z]} mat={M.dark} />
      <Box size={[w, 2.8, 0.06]} pos={[x, 1.4, z - d / 2]} mat={M.glass} cast={false} />
      <Box size={[0.06, 2.8, d]} pos={[x + w / 2, 1.4, z]} mat={M.glass} cast={false} />
      <Box size={[0.06, 2.8, d]} pos={[x - w / 2, 1.4, z]} mat={M.glass} cast={false} />
      <Box size={[w, 0.12, d]} pos={[x, 2.86, z]} mat={M.wallDark} />
      {[-2, 1.5].map((dx) => (
        <group key={dx}>
          <Furniture url={`${FURN}/desk.glb`} pos={[x + dx, 0.05, z - 1.9]} width={1.5} />
          <Furniture url={`${FURN}/computerScreen.glb`} pos={[x + dx, 0.8, z - 2.05]} width={0.55} />
          <Furniture url={`${FURN}/chairDesk.glb`} pos={[x + dx, 0.05, z - 1.0]} rotY={Math.PI} width={0.6} />
        </group>
      ))}
      {/* the wall of live dashboards */}
      <Box size={[6.4, 1.6, 0.08]} pos={[x, 1.75, z + d / 2 - 0.2]} mat={M.screen} cast={false} />
      <Furniture url={`${FURN}/pottedPlant.glb`} pos={[x + 3.8, 0.05, z + 2.6]} width={0.5} />
      <Text position={[x, 3.1, z - d / 2 - 0.05]} fontSize={0.42} color="#2f3237" anchorX="center">
        CONTROL ROOM · WMS
      </Text>
    </group>
  );
}
function Chargers({ geek }: { geek: boolean }) {
  const M = mats();
  return (
    <group>
      {CHARGERS.map(([x, z], i) => (
        <group key={i}>
          <Box size={[1.1, 0.04, 1.1]} pos={[x, 0.02, z - 0.6]} mat={geek ? M.geekNavy : M.dark} />
          {geek ? (
            /* 3 kW wireless fast-charging floor induction ring and status pillar */
            <>
              <Box size={[0.85, 0.015, 0.85]} pos={[x, 0.045, z - 0.6]} mat={M.geekCyan} cast={false} />
              <Box size={[0.52, 1.85, 0.28]} pos={[x, 0.92, z + 0.25]} mat={M.geekNavy} />
              <Box size={[0.38, 0.24, 0.02]} pos={[x, 1.42, z + 0.1]} mat={M.geekCyan} cast={false} />
              <Box size={[0.42, 0.28, 0.08]} pos={[x, 0.28, z - 0.02]} mat={M.steel} />
            </>
          ) : (
            <>
              <Box size={[0.5, 2.1, 0.35]} pos={[x, 1.05, z + 0.25]} mat={M.frame} />
              <Box size={[0.36, 0.22, 0.02]} pos={[x, 1.55, z + 0.06]} mat={M.screen} cast={false} />
              {/* spare packs on the rack */}
              {[0, 1].map((k) => (
                <Box key={k} size={[0.26, 0.3, 0.2]} pos={[x - 0.12 + k * 0.24, 0.6, z + 0.05]} mat={M.dark} />
              ))}
            </>
          )}
        </group>
      ))}
      <Text position={[27, 2.6, -16.4]} fontSize={0.4} color="#2f3237" anchorX="center">
        {geek ? "GEEK+ 3 kW WIRELESS CHARGERS" : "ST-4 BATTERY SWAP"}
      </Text>
    </group>
  );
}

export function Structures({ night, mode }: { night: boolean; mode: Mode }) {
  const geek = mode === "geekplus";
  return (
    <group>
      <Hall night={night} geek={geek} />
      <Containers />
      <InboundLines />
      <PalletRacks />
      <MiniLoadRacks />
      <Stations />
      <Sorter />
      <Lorries />
      <ControlRoom />
      {mode !== "today" ? <Chargers geek={geek} /> : null}
    </group>
  );
}
useGLTF.preload(`${FURN}/desk.glb`);
useGLTF.preload(`${FURN}/computerScreen.glb`);
useGLTF.preload(`${FURN}/chairDesk.glb`);
useGLTF.preload(`${FURN}/pottedPlant.glb`);
