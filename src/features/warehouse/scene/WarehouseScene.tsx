"use client";
import { Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { OFFICE_ENVIRONMENT_HDR } from "@/features/retro-office/systems/atmosphere";
import type { Mode, Shift } from "../sim/actors";
import type { ZoneKey } from "../sim/layout";
import type { Cam } from "../sim/content";
import { type Pin, Pins } from "./pins";
import { type Clock, Machines } from "./machines";
import { Structures } from "./structures";
import { Workforce } from "./workforce";

function Ticker({ clock }: { clock: Clock }) {
  useFrame((_, dt) => {
    if (!clock.paused) clock.t += Math.min(0.1, dt) * clock.speed;
  });
  return null;
}

// flies the camera to a view (a tour stop, a process step, a humanoid area); any drag, wheel or touch hands the
// camera to the visitor
function CameraFlight({ view, onUser }: { view: Cam; onUser: () => void }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const fly = useRef({ t: 0, from: new THREE.Vector3(), fromT: new THREE.Vector3(), active: false });
  useEffect(() => {
    const c = controls.current;
    fly.current = { t: 0, from: camera.position.clone(), fromT: c ? c.target.clone() : new THREE.Vector3(), active: true };
  }, [view, camera]);
  useFrame((_, dt) => {
    const f = fly.current;
    const c = controls.current;
    if (!f.active || !c) return;
    f.t = Math.min(1, f.t + dt / 2.2);
    const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
    const to = new THREE.Vector3(...view.pos);
    const toT = new THREE.Vector3(...view.target);
    camera.position.lerpVectors(f.from, to, k);
    // arc up and over on long moves so the camera never cuts through racking
    camera.position.y += Math.sin(Math.PI * k) * Math.min(14, f.from.distanceTo(to) * 0.25);
    c.target.lerpVectors(f.fromT, toT, k);
    c.update();
    if (f.t >= 1) f.active = false;
  });
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI * 0.47}
      minDistance={3}
      maxDistance={95}
      onStart={() => {
        fly.current.active = false;
        onUser();
      }}
    />
  );
}

function Lights({ night }: { night: boolean }) {
  const { scene } = useThree();
  useEffect(() => {
    scene.background = new THREE.Color(night ? "#121822" : "#dfe4e8");
    scene.fog = new THREE.Fog(night ? "#121822" : "#dfe4e8", 70, 170);
  }, [night, scene]);
  return (
    <>
      <hemisphereLight args={[night ? "#7f93b8" : "#f5f7fa", night ? "#2a2c33" : "#b8b2a6", night ? 0.55 : 0.85]} />
      <directionalLight
        position={night ? [20, 40, -30] : [-28, 48, 26]}
        intensity={night ? 0.35 : 1.9}
        color={night ? "#a9bfe6" : "#fff6ea"}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-58}
        shadow-camera-right={58}
        shadow-camera-top={42}
        shadow-camera-bottom={-42}
        shadow-camera-far={140}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* the high-bay lamps light the floor at night */}
      {night
        ? [-24, -8, 8, 24].flatMap((x) => [-10, 10].map((z) => <pointLight key={`${x}${z}`} position={[x, 9.5, z]} intensity={110} distance={34} decay={1.6} color="#fff1dc" />))
        : null}
    </>
  );
}

export function WarehouseScene({ clock, mode, shift, labels, view, pins, zone, onPick, onUser }: { clock: Clock; mode: Mode; shift: Shift; labels: boolean; view: Cam; pins: Pin[]; zone: ZoneKey | null; onPick: (i: number) => void; onUser: () => void }) {
  const night = shift === "night";
  // TEMP DEBUG bisect
  const off = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("off") ?? "").split(",") : [];
  return (
    <Canvas shadows={off.includes("shadows") ? false : { type: THREE.PCFSoftShadowMap }} dpr={[1, 2]} camera={{ position: view.pos, fov: 40, near: 0.3, far: 400 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: night ? 0.9 : 1.0 }} style={{ width: "100%", height: "100%" }}>
      <Ticker clock={clock} />
      <Lights night={night} />
      {!off.includes("env") && <Suspense fallback={null}>
        <Environment files={OFFICE_ENVIRONMENT_HDR} environmentIntensity={night ? 0.18 : 0.55} />
      </Suspense>}
      {!off.includes("structures") && <Suspense fallback={null}>
        <Structures night={night} mode={mode} />
      </Suspense>}
      {!off.includes("machines") && <Machines clock={clock} mode={mode} shift={shift} labels={labels} />}
      {!off.includes("workforce") && <Suspense fallback={null}>
        <Workforce clock={clock} mode={mode} shift={shift} labels={labels} />
      </Suspense>}
      {!off.includes("pins") && <Suspense fallback={null}>
        <Pins pins={pins} zone={zone} onPick={onPick} />
      </Suspense>}
      <CameraFlight view={view} onUser={onUser} />
    </Canvas>
  );
}
