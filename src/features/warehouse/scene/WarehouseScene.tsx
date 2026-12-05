"use client";
import { Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Component, type ReactNode, Suspense, useEffect, useRef } from "react";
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
    scene.background = new THREE.Color(night ? "#0e141f" : "#cbd5e1");
    scene.fog = new THREE.Fog(night ? "#0e141f" : "#cbd5e1", 78, 190);
  }, [night, scene]);
  return (
    <>
      <hemisphereLight args={[night ? "#7b93bd" : "#eef4fb", night ? "#1f232c" : "#8f8b82", night ? 0.5 : 0.72]} />
      {/* Warm primary sun / cool night key light with crisp shadows */}
      <directionalLight
        position={night ? [22, 42, -28] : [-32, 50, 28]}
        intensity={night ? 0.48 : 2.25}
        color={night ? "#9db8e6" : "#fff4e2"}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-56}
        shadow-camera-right={56}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-camera-far={145}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />
      {/* Cool architectural rim/fill light from the opposite angle so shadowed aisles & robots keep depth */}
      <directionalLight
        position={night ? [-28, 24, 30] : [36, 26, -24]}
        intensity={night ? 0.35 : 0.65}
        color={night ? "#46689e" : "#c5ddff"}
      />
      {/* High-bay industrial lamps light the floor at night */}
      {night
        ? [-24, -8, 8, 24].flatMap((x) =>
            [-10, 10].map((z) => (
              <pointLight key={`${x}${z}`} position={[x, 9.5, z]} intensity={125} distance={36} decay={1.55} color="#fff0d6" />
            )),
          )
        : null}
    </>
  );
}

class PostFxBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function PostFX({ night }: { night: boolean }) {
  return (
    <PostFxBoundary>
      <EffectComposer multisampling={0}>
        <N8AO halfRes depthAwareUpsampling quality="medium" aoRadius={0.9} distanceFalloff={0.85} intensity={night ? 1.5 : 1.75} />
        <Bloom mipmapBlur intensity={night ? 0.52 : 0.32} luminanceThreshold={1.08} luminanceSmoothing={0.28} />
        <Vignette eskil={false} offset={0.24} darkness={night ? 0.46 : 0.24} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
      </EffectComposer>
    </PostFxBoundary>
  );
}

export function WarehouseScene({ clock, mode, shift, labels, view, pins, zone, onPick, onUser }: { clock: Clock; mode: Mode; shift: Shift; labels: boolean; view: Cam; pins: Pin[]; zone: ZoneKey | null; onPick: (i: number) => void; onUser: () => void }) {
  const night = shift === "night";
  const off = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("off") ?? "").split(",") : [];
  return (
    <Canvas
      shadows={off.includes("shadows") ? false : { type: THREE.PCFSoftShadowMap }}
      dpr={[1, 1.5]}
      camera={{ position: view.pos, fov: 40, near: 0.3, far: 400 }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: night ? 0.95 : 1.04 }}
      style={{ width: "100%", height: "100%" }}
    >
      <Ticker clock={clock} />
      <Lights night={night} />
      {!off.includes("env") && (
        <Suspense fallback={null}>
          <Environment files={OFFICE_ENVIRONMENT_HDR} environmentIntensity={night ? 0.3 : 0.85} />
        </Suspense>
      )}
      {!off.includes("structures") && (
        <Suspense fallback={null}>
          <Structures night={night} mode={mode} />
        </Suspense>
      )}
      {!off.includes("machines") && <Machines clock={clock} mode={mode} shift={shift} labels={labels} />}
      {!off.includes("workforce") && (
        <Suspense fallback={null}>
          <Workforce clock={clock} mode={mode} shift={shift} labels={labels} />
        </Suspense>
      )}
      {!off.includes("pins") && (
        <Suspense fallback={null}>
          <Pins pins={pins} zone={zone} onPick={onPick} />
        </Suspense>
      )}
      {!off.includes("post") && <PostFX night={night} />}
      <CameraFlight view={view} onUser={onUser} />
    </Canvas>
  );
}
