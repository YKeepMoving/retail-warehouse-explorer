"use client";
// Pins that point at the area a process step or a humanoid opportunity refers to: a stem from the floor, a numbered
// head that always faces the camera, a pulsing ring under the active one, and the active area's zone washed on the
// floor with its name. Clicking a pin selects it.
import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { type ZoneKey, ZONES } from "../sim/layout";
import { SceneText } from "./GlbAsset";

export type Pin = { pos: [number, number, number]; label: string; active: boolean; kind: "system" | "humanoid" | "geekplus" };

function PinMark({ pin, onPick }: { pin: Pin; onPick: () => void }) {
  const ring = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const col = pin.kind === "geekplus" ? "#00d2ff" : pin.kind === "humanoid" ? "#e2582b" : "#f2b632";
  useFrame(({ clock }) => {
    const k = (clock.elapsedTime * 0.9) % 1;
    if (ring.current) {
      ring.current.scale.setScalar(0.6 + k * 1.8);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = pin.active ? 0.85 * (1 - k) : 0;
    }
    if (head.current) head.current.position.y = pin.pos[1] + (pin.active ? 0.12 * Math.sin(clock.elapsedTime * 3) : 0);
  });
  const s = pin.active ? 1.25 : 1;
  return (
    <group
      position={[pin.pos[0], 0, pin.pos[2]]}
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <mesh position={[0, pin.pos[1] / 2, 0]}>
        <cylinderGeometry args={[0.025, 0.025, pin.pos[1], 6]} />
        <meshBasicMaterial color={col} toneMapped={false} transparent opacity={pin.active ? 0.95 : 0.6} />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.45, 0.55, 40]} />
        <meshBasicMaterial color={col} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
      <group ref={head} position={[0, pin.pos[1], 0]} scale={[s, s, s]}>
        <Billboard>
          <mesh>
            <circleGeometry args={[0.26, 28]} />
            <meshBasicMaterial color={pin.active ? col : "#1f2a37"} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -0.005]}>
            <circleGeometry args={[0.31, 28]} />
            <meshBasicMaterial color={col} toneMapped={false} />
          </mesh>
          <SceneText position={[0, 0, 0.01]} fontSize={0.27} color={pin.active ? "#1f2a37" : "#f3f2ef"} anchorX="center" anchorY="middle">
            {pin.label}
          </SceneText>
        </Billboard>
      </group>
    </group>
  );
}

function ZoneWash({ zone, kind }: { zone: ZoneKey; kind: Pin["kind"] }) {
  const Z = ZONES[zone];
  const w = Z.x1 - Z.x0;
  const d = Z.z1 - Z.z0;
  const col = kind === "geekplus" ? "#00d2ff" : kind === "humanoid" ? "#e2582b" : "#f2b632";
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = 0.16 + 0.07 * Math.sin(clock.elapsedTime * 2.4);
  });
  const edge = (x: number, z: number, sx: number, sz: number, k: string) => (
    <mesh key={k} position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[sx, sz]} />
      <meshBasicMaterial color={col} toneMapped={false} />
    </mesh>
  );
  return (
    <group>
      <mesh position={[(Z.x0 + Z.x1) / 2, 0.025, (Z.z0 + Z.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial ref={mat} color={col} transparent opacity={0.18} depthWrite={false} toneMapped={false} />
      </mesh>
      {edge((Z.x0 + Z.x1) / 2, Z.z0, w, 0.12, "a")}
      {edge((Z.x0 + Z.x1) / 2, Z.z1, w, 0.12, "b")}
      {edge(Z.x0, (Z.z0 + Z.z1) / 2, 0.12, d, "c")}
      {edge(Z.x1, (Z.z0 + Z.z1) / 2, 0.12, d, "d")}
      <SceneText position={[(Z.x0 + Z.x1) / 2, 0.04, Z.z1 - 0.9]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.7} color={col} anchorX="center" anchorY="middle" outlineWidth={0.03} outlineColor="#1f2a37">
        {Z.name.toUpperCase()}
      </SceneText>
    </group>
  );
}

export function Pins({ pins, zone, onPick }: { pins: Pin[]; zone: ZoneKey | null; onPick: (i: number) => void }) {
  const kind = pins[0]?.kind ?? "system";
  return (
    <group>
      {zone ? <ZoneWash zone={zone} kind={kind} /> : null}
      {pins.map((p, i) => (
        <PinMark key={`${p.label}-${i}-${p.pos.join()}`} pin={p} onPick={() => onPick(i)} />
      ))}
    </group>
  );
}
