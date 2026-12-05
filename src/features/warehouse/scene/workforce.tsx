"use client";
// The people and the ST-4s. People are Hermes3D's own office avatar (AgentModel) in hi-vis, fed through the same
// RenderAgent ref the office uses; ST-4s are the teardown model (robot.js) posed by the warehouse gait. Both read the
// roster's pure state at the clock's time; whatever they carry is drawn in their hands.
import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GlbAsset, SceneText, WAREHOUSE_GLB } from "./GlbAsset";
import { CANVAS_H, CANVAS_W, SCALE } from "@/features/retro-office/core/constants";
import type { RenderAgent } from "@/features/retro-office/core/types";
import { AgentModel } from "@/features/retro-office/objects/agents";
import { createDefaultAgentAvatarProfile, type AgentAvatarProfile } from "@/lib/avatars/profile";
import { buildGino1, buildM1000 } from "../robot/gino";
import { buildRobot } from "../robot/robot.js";
import { newGaitMemory, robotPose } from "../robot/gait";
import { type Actor, type ActorState, type Mode, roster, type Shift } from "../sim/actors";
import { CAGE_SPOT, CHUTES } from "../sim/layout";
import type { Clock } from "./machines";
import { mats } from "./materials";

// Hermes3D's avatar is ~1.05 m tall at office scale; ×1.6 brings a person to ~1.68 m next to the 1.72 m ST-4
const HUMAN_K = 1.6;
const toCanvas = (wx: number, wz: number) => ({ x: (wx / HUMAN_K + (CANVAS_W * SCALE) / 2) / SCALE, y: (wz / HUMAN_K + (CANVAS_H * SCALE) / 2) / SCALE });
const facingOf = (psi: number) => Math.atan2(Math.cos(psi), -Math.sin(psi));
const PALETTE = { shell: "#efeeea", dark: "#2d3036", metal: "#8d939a", rubber: "#1d1e21", spar: "#b7bcc2", accent: "#e2582b", tote: "#5d6f80", toteDark: "#262c33", carton: "#c7a57a" };
const ROLE_SHORT: Record<string, string> = {
  "Container unload": "Unloader",
  "Decant to totes": "Decant",
  "Pick-to-light": "Picker",
  "Sorter exceptions": "Exceptions",
  "Roll cage loading": "Loader",
  "Dock lead": "Dock lead",
  "QC inspector": "QC",
  "Despatch checker": "Despatch",
  "Replenishment planner": "Planner",
  "WMS controller": "WMS",
  "Robot fleet supervisor": "Fleet sup.",
  "Geek+ RMS supervisor": "RMS sup.",
  "Remote RMS supervisor": "Remote RMS",
  "Night supervisor": "Night sup.",
  "Night security": "Security",
  "3 kW wireless charge": "3kW charge",
  "Charging · 15-min swap": "15m swap",
};

const hiVis = (id: string, role: string): AgentAvatarProfile => {
  const base = createDefaultAgentAvatarProfile(id);
  const office = /planner|WMS|supervisor/i.test(role);
  return {
    ...base,
    clothing: { ...base.clothing, topStyle: "jacket", topColor: office ? "#2f5f93" : "#e8b923", bottomStyle: "pants", bottomColor: "#2c3440", shoesColor: "#1d1e21" },
    accessories: { ...base.accessories, hatStyle: office ? "none" : "cap", backpack: false, headset: /lead|supervisor|security/i.test(role) },
  };
};

// a carried carton or tote, in front of the chest
function Carried({ get }: { get: () => { on: boolean; kind: string; x: number; y: number; z: number; psi: number } }) {
  const M = mats();
  const g = useRef<THREE.Group>(null);
  const carton = useRef<THREE.Mesh>(null);
  const tote = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const s = get();
    if (!g.current) return;
    g.current.visible = s.on;
    g.current.position.set(s.x, s.y, s.z);
    g.current.rotation.y = s.psi;
    if (carton.current) carton.current.visible = s.kind === "carton";
    if (tote.current) tote.current.visible = s.kind === "tote";
  });
  return (
    <group ref={g}>
      <mesh ref={carton} material={M.carton} castShadow>
        <boxGeometry args={[0.42, 0.36, 0.48]} />
      </mesh>
      <mesh ref={tote} material={M.storeTote} castShadow>
        <boxGeometry args={[0.38, 0.24, 0.46]} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------ a roll cage, pushed by its mover
function Cage({ get }: { get: () => { on: boolean; x: number; z: number; psi: number } }) {
  const M = mats();
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const s = get();
    if (!g.current) return;
    g.current.visible = s.on;
    g.current.position.set(s.x, 0, s.z);
    g.current.rotation.y = s.psi;
  });
  return (
    <group ref={g}>
      <RollCage />
    </group>
  );
}
export function RollCage({ fill = 1 }: { fill?: number }) {
  const M = mats();
  const posts: [number, number][] = [
    [-0.36, -0.34],
    [0.36, -0.34],
    [-0.36, 0.34],
    [0.36, 0.34],
  ];
  return (
    <group>
      <mesh position={[0, 0.16, 0]} material={M.cage} castShadow>
        <boxGeometry args={[0.8, 0.04, 0.72]} />
      </mesh>
      {posts.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.95, z]} material={M.cage} castShadow>
          <boxGeometry args={[0.03, 1.6, 0.03]} />
        </mesh>
      ))}
      {[0.6, 1.1, 1.6].map((y) =>
        [-0.34, 0.34].map((z) => (
          <mesh key={`${y}${z}`} position={[0, y, z]} material={M.cage}>
            <boxGeometry args={[0.74, 0.02, 0.02]} />
          </mesh>
        )),
      )}
      {Array.from({ length: Math.round(fill * 6) }, (_, i) => (
        <mesh key={i} position={[-0.17 + (i % 2) * 0.34, 0.33 + Math.floor(i / 2) * 0.3, 0]} material={M.storeTote} castShadow>
          <boxGeometry args={[0.32, 0.26, 0.6]} />
        </mesh>
      ))}
    </group>
  );
}

// a compact plate above a worker: cyan dot for Geek+, orange for ST-4, green for a person
export function Plate({ text, robot, geek = false }: { text: string; robot: boolean; geek?: boolean }) {
  const dotCol = geek ? "#00d2ff" : robot ? "#e2582b" : "#3ddc84";
  return (
    <Billboard>
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[0.16 + text.length * 0.085, 0.3]} />
        <meshBasicMaterial color={geek ? "#102036" : "#1f2a37"} transparent opacity={0.88} />
      </mesh>
      <mesh position={[-(0.16 + text.length * 0.085) / 2 + 0.1, 0, 0]}>
        <circleGeometry args={[0.05, 12]} />
        <meshBasicMaterial color={dotCol} />
      </mesh>
      <SceneText position={[0.05, 0, 0]} fontSize={0.15} color="#f3f2ef" anchorX="center" anchorY="middle">
        {text}
      </SceneText>
    </Billboard>
  );
}
function HumanPlate({ get, text }: { get: () => ActorState | undefined; text: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const s = get();
    if (g.current && s) g.current.position.set(s.x, 2.05, s.z);
  });
  return (
    <group ref={g}>
      <Plate text={text} robot={false} />
    </group>
  );
}

// ------------------------------------------------------------ one ST-4, Geek+ Gino 1, or Geek+ M1000 AMR
function Robot({ actor, clock, labels }: { actor: Actor; clock: Clock; labels: boolean }) {
  const modelKind = actor.model ?? "st4";
  const isGeek = modelKind === "gino1" || modelKind === "m1000";
  const R = useMemo(() => {
    if (modelKind === "gino1") return { kind: "gino1" as const, inst: buildGino1() };
    if (modelKind === "m1000") return { kind: "m1000" as const, inst: buildM1000() };
    return { kind: "st4" as const, inst: buildRobot(PALETTE) };
  }, [modelKind]);
  const mem = useRef(newGaitMemory());
  const st = useRef<ActorState | null>(null);
  const plate = useRef<THREE.Group>(null);
  const m1000Ref = useRef<THREE.Group>(null);
  useEffect(() => () => R.inst.group.traverse((o: THREE.Object3D) => (o as THREE.Mesh).geometry?.dispose?.()), [R]);
  useFrame((_, dt) => {
    const s = actor.at(clock.t);
    st.current = s;
    const pose = robotPose(s, clock.t, Math.min(0.1, dt), mem.current);
    const soc = 0.68 + 0.28 * Math.abs(Math.sin(actor.id.length + clock.t * 0.008));
    if (R.kind === "gino1") R.inst.update(pose, s, soc);
    else if (R.kind === "m1000") {
      if (m1000Ref.current) {
        m1000Ref.current.position.set(s.x, 0, s.z);
        m1000Ref.current.rotation.y = pose.psi;
      } else {
        R.inst.update(pose, s);
      }
    } else R.inst.update(pose, null, { iso: 0, soc });
    if (plate.current) {
      const py = R.kind === "m1000" ? (s.act === "push" ? 2.05 : 0.85) : 2.15;
      plate.current.position.set(s.x, py, s.z);
    }
  });
  const hold = () => {
    const s = st.current;
    if (!s || !s.hold || s.act === "push" || R.kind === "m1000") return { on: false, kind: "", x: 0, y: 0, z: 0, psi: 0 };
    const f = [Math.cos(mem.current.psi), -Math.sin(mem.current.psi)];
    const low = s.act === "lift" ? 0.25 : 0;
    return { on: true, kind: s.hold, x: s.x + f[0] * 0.46, y: 1.02 - low, z: s.z + f[1] * 0.46, psi: mem.current.psi };
  };
  const cage = () => {
    const s = st.current;
    if (!s || s.act !== "push") return { on: false, x: 0, z: 0, psi: 0 };
    const f = [Math.cos(mem.current.psi), -Math.sin(mem.current.psi)];
    const d = R.kind === "m1000" ? 0.88 : 0.95;
    return { on: true, x: s.x + f[0] * d, z: s.z + f[1] * d, psi: mem.current.psi };
  };
  const labelText =
    R.kind === "m1000"
      ? "Geek+ M1000 · Cage AMR"
      : `${R.kind === "gino1" ? "Gino 1" : "ST-4"} · ${ROLE_SHORT[actor.role] ?? actor.role}`;
  return (
    <group>
      {R.kind === "m1000" ? (
        <group ref={m1000Ref}>
          <Suspense fallback={<primitive object={R.inst.group} />}>
            <GlbAsset url={WAREHOUSE_GLB.amrM1000} size={[1.15, 0.44, 0.82]} rotY={Math.PI / 2} />
          </Suspense>
        </group>
      ) : (
        <primitive object={R.inst.group} />
      )}
      <Carried get={hold} />
      {actor.role === "Roll cage loading" ? <Cage get={cage} /> : null}
      {labels ? (
        <group ref={plate}>
          <Plate text={labelText} robot geek={isGeek} />
        </group>
      ) : null}
    </group>
  );
}

// full cages waiting at the chutes; a chute's cage is the one its mover is pushing, so it leaves with it
function ChuteCages({ crew, clock }: { crew: Actor[]; clock: Clock }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    CHUTES.forEach((_, i) => {
      const mover = crew.find((a) => a.id === `cage-${i}`);
      const g = refs.current[i];
      if (g) g.visible = !mover || mover.at(clock.t).act !== "push";
    });
  });
  return (
    <group>
      {CHUTES.map((z, i) => (
        <group key={z} ref={(g) => void (refs.current[i] = g)} position={[CAGE_SPOT, 0, z]}>
          <RollCage fill={0.5 + 0.5 * ((i * 3) % 2)} />
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------ the crew
export function Workforce({ clock, mode, shift, labels }: { clock: Clock; mode: Mode; shift: Shift; labels: boolean }) {
  const crew = useMemo(() => roster(mode, shift), [mode, shift]);
  const people = useMemo(() => crew.filter((a) => a.kind === "human"), [crew]);
  const robots = useMemo(() => crew.filter((a) => a.kind === "robot"), [crew]);
  // Hermes3D avatars read RenderAgents from a ref, exactly as in the office
  const agentsRef = useRef<RenderAgent[]>([]);
  const lookupRef = useRef(new Map<string, RenderAgent>());
  const states = useRef(new Map<string, ActorState>());
  const profiles = useMemo(() => new Map(people.map((p) => [p.id, hiVis(p.id, p.role)])), [people]);
  useMemo(() => {
    agentsRef.current = people.map((p, i) => {
      const s = p.at(clock.t);
      const c = toCanvas(s.x, s.z);
      return {
        id: p.id,
        name: ROLE_SHORT[p.role] ?? p.role,
        status: "working",
        color: "#e8b923",
        item: "",
        x: c.x,
        y: c.y,
        targetX: c.x,
        targetY: c.y,
        path: [],
        facing: facingOf(s.psi),
        frame: 0,
        walkSpeed: 0,
        phaseOffset: i * 3,
        state: "standing",
      } as RenderAgent;
    });
    lookupRef.current = new Map(agentsRef.current.map((a) => [a.id, a]));
  }, [people, clock]);
  useFrame(() => {
    for (const p of people) {
      const a = lookupRef.current.get(p.id);
      if (!a) continue;
      const s = p.at(clock.t);
      states.current.set(p.id, s);
      const c = toCanvas(s.x, s.z);
      a.x = c.x;
      a.y = c.y;
      a.facing = facingOf(s.psi);
      a.state = s.walking ? "walking" : "standing";
      // walk cycle locked to distance: one leg swing per 0.9 m stride, like the ST-4
      a.frame = (s.dist / 0.9) * ((Math.PI * 2) / 0.15) + (s.act === "pick" || s.act === "lift" ? clock.t * 4 : 0);
    }
  });
  const holdOf = (id: string) => () => {
    const s = states.current.get(id);
    if (!s || !s.hold || s.act === "push") return { on: false, kind: "", x: 0, y: 0, z: 0, psi: 0 };
    const f = [Math.cos(s.psi), -Math.sin(s.psi)];
    return { on: true, kind: s.hold, x: s.x + f[0] * 0.42, y: s.act === "lift" ? 0.8 : 0.95, z: s.z + f[1] * 0.42, psi: s.psi };
  };
  const cageOf = (id: string) => () => {
    const s = states.current.get(id);
    if (!s || s.act !== "push") return { on: false, x: 0, z: 0, psi: 0 };
    const f = [Math.cos(s.psi), -Math.sin(s.psi)];
    return { on: true, x: s.x + f[0] * 0.95, z: s.z + f[1] * 0.95, psi: s.psi };
  };
  return (
    <group>
      <group scale={[HUMAN_K, HUMAN_K, HUMAN_K]}>
        {people.map((p) => (
          <AgentModel
            key={p.id}
            agentId={p.id}
            name=""
            subtitle={null}
            status="working"
            color="#e8b923"
            appearance={profiles.get(p.id)}
            agentsRef={agentsRef}
            agentLookupRef={lookupRef}
          />
        ))}
      </group>
      {people.map((p) => (
        <group key={p.id}>
          <Carried get={holdOf(p.id)} />
          {p.role === "Roll cage loading" ? <Cage get={cageOf(p.id)} /> : null}
          {labels ? <HumanPlate get={() => states.current.get(p.id)} text={ROLE_SHORT[p.role] ?? p.role} /> : null}
        </group>
      ))}
      {robots.map((r) => (
        <Robot key={r.id} actor={r} clock={clock} labels={labels} />
      ))}
      <ChuteCages crew={crew} clock={clock} />
    </group>
  );
}
