"use client";
// The /warehouse screen: the 3D DC with three ways in. Process flow is the guided tour, station by station. Systems
// lists what the reference DC runs (WMS, ASRS, AMR mini-load, pick-to-light, conveyors and sorter, despatch); each
// opens its features and process flow, and every step is pinned to the area of the hall it happens in. Humanoid /
// Geek+ areas pins where ST-4 bipeds or Geek+ (Gino 1 wheeled humanoids, RS8 RoboShuttles, F-Series forklifts and
// M1000 roll-cage AMRs) take over, with the reasoning. Plus Today / With ST-4 / With Geek+, day / night, and KPIs.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Mode, roster, type Shift } from "./sim/actors";
import { type Cam, camOn, GEEKPLUS_AREAS, HUMANOID_AREAS, KPI_NOTE, KPIS, SOURCES, type SourceId, STOPS, SYSTEMS } from "./sim/content";
import { ZONES } from "./sim/layout";
import type { Clock } from "./scene/machines";
import type { Pin } from "./scene/pins";
import { WarehouseScene } from "./scene/WarehouseScene";

const TOUR_S = 13;
const SRC_IDS = Object.keys(SOURCES) as SourceId[];
const srcNo = (id: SourceId) => SRC_IDS.indexOf(id) + 1;
type Tab = "process" | "systems" | "humanoid";

// ?tab=systems&sys=2&step=1 · ?tab=humanoid&area=3&mode=geekplus · ?stop=3&mode=st4&shift=night&tour=0
const q = typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
const qn = (k: string, max: number) => Math.max(0, Math.min(max - 1, Number(q.get(k) ?? 0) || 0));
const qTab = (["process", "systems", "humanoid"] as Tab[]).find((t) => t === q.get("tab")) ?? "process";
const qMode = (): Mode => {
  const m = q.get("mode");
  if (m === "st4" || m === "today" || m === "geekplus") return m;
  return "geekplus";
};

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-md border border-white/15 bg-black/30 p-0.5">
      {options.map(([v, label]) => {
        const active = value === v;
        const activeCls = v === "geekplus" ? "bg-cyan-400 text-zinc-950" : "bg-amber-400 text-zinc-950";
        return (
          <button key={v} type="button" onClick={() => onChange(v)} className={`rounded px-3 py-1 text-[11px] font-semibold uppercase tracking-wider transition ${active ? activeCls : "text-zinc-300 hover:text-white"}`}>
            {label}
          </button>
        );
      })}
    </div>
  );
}
const Badge = ({ children, tone }: { children: React.ReactNode; tone: "amber" | "orange" | "zinc" | "emerald" | "cyan" }) => {
  const c = {
    amber: "bg-amber-400 text-zinc-950",
    orange: "bg-[#e2582b] text-white",
    zinc: "bg-zinc-700 text-zinc-200",
    emerald: "bg-emerald-500/90 text-zinc-950",
    cyan: "bg-cyan-400 text-zinc-950",
  }[tone];
  return <span className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${c}`}>{children}</span>;
};
const Src = ({ id }: { id: SourceId }) => <span className="ml-0.5 align-super text-[9px] text-amber-300">[{srcNo(id)}]</span>;
const Where = ({ zone, active }: { zone: keyof typeof ZONES; active?: boolean }) => (
  <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] ${active ? "bg-amber-400/20 text-amber-200" : "bg-white/5 text-zinc-400"}`}>
    <svg width="9" height="11" viewBox="0 0 9 11" aria-hidden>
      <path d="M4.5 0.5C2.3 0.5 0.6 2.2 0.6 4.3c0 2.9 3.9 6.2 3.9 6.2s3.9-3.3 3.9-6.2C8.4 2.2 6.7 0.5 4.5 0.5z" fill="currentColor" />
      <circle cx="4.5" cy="4.3" r="1.4" fill="#18181b" />
    </svg>
    {ZONES[zone].name}
  </span>
);

export function WarehouseScreen() {
  const [mode, setMode] = useState<Mode>(qMode);
  const [shift, setShift] = useState<Shift>(q.get("shift") === "night" ? "night" : "day");
  const [tab, setTab] = useState<Tab>(qTab);
  const [stopIdx, setStopIdx] = useState(qn("stop", STOPS.length));
  const [sysIdx, setSysIdx] = useState(qn("sys", SYSTEMS.length));
  const [stepIdx, setStepIdx] = useState(Number(q.get("step") ?? 0) || 0);
  const [areaIdx, setAreaIdx] = useState(qn("area", HUMANOID_AREAS.length));
  const [touring, setTouring] = useState(q.get("tour") !== "0" && qTab === "process");
  const [labels, setLabels] = useState(true);
  const [panels, setPanels] = useState(true);
  const [showSources, setShowSources] = useState(false);
  const [speed, setSpeed] = useState(1);
  const clock = useRef<Clock>({ t: 0, speed: 1, paused: false }).current;
  useEffect(() => {
    clock.speed = speed;
  }, [speed, clock]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "h" && !(e.target instanceof HTMLInputElement)) setPanels((v) => !v);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  // the tour: laps cycling through Today, ST-4, and Geek+ across day and night shifts
  const lap = useRef(0);
  useEffect(() => {
    if (!touring || tab !== "process") return;
    const modes: Mode[] = ["geekplus", "today", "st4"];
    const id = setInterval(() => {
      setStopIdx((i) => {
        const n = (i + 1) % STOPS.length;
        if (n === 0) {
          lap.current = (lap.current + 1) % 6;
          setMode(modes[lap.current % 3]);
          setShift(lap.current >= 3 ? "night" : "day");
        }
        return n;
      });
    }, TOUR_S * 1000);
    return () => clearInterval(id);
  }, [touring, tab]);

  const geek = mode === "geekplus";
  const activeAreas = geek ? GEEKPLUS_AREAS : HUMANOID_AREAS;
  const stop = STOPS[stopIdx];
  const sys = SYSTEMS[sysIdx];
  const step = sys.steps[Math.min(stepIdx, sys.steps.length - 1)];
  const area = activeAreas[Math.min(areaIdx, activeAreas.length - 1)];
  // what the 3D view looks at, the pins it shows and the area it washes; memoised so a flight starts only on a change
  const { view, pins, zone } = useMemo((): { view: Cam; pins: Pin[]; zone: keyof typeof ZONES | null } => {
    if (tab === "systems")
      return {
        view: step.cam ?? camOn(step.pin),
        pins: sys.steps.map((s, i) => ({ pos: s.pin, label: String(i + 1), active: s === step, kind: "system" })),
        zone: step.zone,
      };
    if (tab === "humanoid")
      return {
        view: area.cam ?? camOn(area.pin),
        pins: activeAreas.map((a, i) => ({ pos: a.pin, label: String(i + 1), active: a === area, kind: geek ? "geekplus" : "humanoid" })),
        zone: area.zone,
      };
    return { view: stop.cam, pins: [], zone: stop.zone };
  }, [tab, stop, sys, step, area, activeAreas, geek]);
  const onPick = (i: number) => {
    if (tab === "systems") setStepIdx(i);
    if (tab === "humanoid") setAreaIdx(i);
  };
  const openTab = (t: Tab) => {
    setTab(t);
    if (t !== "process") setTouring(false);
    if (t === "humanoid" && mode === "today") setMode("geekplus");
  };
  const crew = useMemo(() => roster(mode, shift), [mode, shift]);
  const people = crew.filter((a) => a.kind === "human").length;
  const robots = crew.filter((a) => a.kind === "robot").length;
  const charging = crew.filter((a) => a.zone === "charge").length;
  const stepNo = sys.steps.indexOf(step);

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-900 font-sans text-zinc-100">
      <WarehouseScene clock={clock} mode={mode} shift={shift} labels={labels} view={view} pins={pins} zone={zone} onPick={onPick} onUser={() => setTouring(false)} />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto rounded-lg border border-white/10 bg-zinc-950/80 px-4 py-3 backdrop-blur">
          <div className="flex items-baseline gap-3">
            <h1 className="font-[family-name:var(--font-display)] text-3xl leading-none tracking-wide text-white">RETAIL DISTRIBUTION CENTRE</h1>
            <Badge tone="amber">concept</Badge>
            {geek ? <Badge tone="cyan">Geek+ Ecosystem</Badge> : null}
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">
            {geek
              ? "Geek+ deployment: Gino 1 wheeled humanoids, RS8 RoboShuttle mini-load, F-Series autonomous forklift & M1000 roll-cage AMRs"
              : "A multi-category retail DC concept comparing manual, ST-4 biped & Geek+ automation · built on Hermes3D"}
          </p>
        </div>
        <div className="pointer-events-auto flex flex-col items-end gap-2 rounded-lg border border-white/10 bg-zinc-950/80 p-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <Seg
              value={mode}
              options={[
                ["today", "Today"],
                ["st4", "With ST-4"],
                ["geekplus", "With Geek+"],
              ]}
              onChange={setMode}
            />
            <Seg value={shift} options={[["day", "Day shift"], ["night", "Night shift"]]} onChange={setShift} />
          </div>
          <div className="flex items-center gap-3 text-[11px] text-zinc-300">
            {tab === "process" ? (
              <button type="button" onClick={() => setTouring((v) => !v)} className="rounded border border-white/15 px-2 py-0.5 hover:bg-white/10">
                {touring ? "❚❚ Pause tour" : "▶ Auto tour"}
              </button>
            ) : null}
            <label className="flex items-center gap-1">
              speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded border border-white/15 bg-zinc-900 px-1 py-0.5">
                {[0.5, 1, 2, 4].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /> labels
            </label>
            <label className="flex items-center gap-1" title="H">
              <input type="checkbox" checked={panels} onChange={(e) => setPanels(e.target.checked)} /> panels
            </label>
            <button type="button" onClick={() => setShowSources(true)} className="underline decoration-dotted hover:text-white">
              sources
            </button>
            <Link href="/office" className="underline decoration-dotted hover:text-white">
              office
            </Link>
          </div>
        </div>
      </div>

      {/* left: tabs and their lists */}
      <div className="absolute left-4 top-28 w-64 rounded-lg border border-white/10 bg-zinc-950/85 p-2 backdrop-blur">
        <div className="mb-2 grid grid-cols-3 gap-1 rounded-md bg-black/30 p-0.5 text-[10.5px] font-semibold">
          {(
            [
              ["process", "Process flow"],
              ["systems", "Systems"],
              ["humanoid", geek ? "Geek+ zones" : "Robot areas"],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              onClick={() => openTab(t)}
              className={`rounded px-1 py-1.5 leading-tight transition ${tab === t ? (geek && t === "humanoid" ? "bg-cyan-400 text-zinc-950" : "bg-amber-400 text-zinc-950") : "text-zinc-300 hover:bg-white/10"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "process"
          ? STOPS.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setStopIdx(i);
                  setTouring(false);
                }}
                className={`block w-full rounded px-2 py-1.5 text-left text-[12px] transition ${i === stopIdx ? "bg-amber-400 font-semibold text-zinc-950" : "text-zinc-300 hover:bg-white/10"}`}
              >
                {s.title}
              </button>
            ))
          : null}
        {tab === "systems"
          ? SYSTEMS.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setSysIdx(i);
                  setStepIdx(0);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[12px] transition ${i === sysIdx ? "bg-amber-400 font-semibold text-zinc-950" : "text-zinc-300 hover:bg-white/10"}`}
              >
                <span>{s.short}</span>
                <span className={`text-[9px] uppercase tracking-wider ${i === sysIdx ? "text-zinc-800" : geek ? "text-cyan-400" : s.status === "reported" ? "text-emerald-400" : "text-zinc-500"}`}>
                  {geek ? s.geekProduct.replace("Geek+ ", "") : s.status}
                </span>
              </button>
            ))
          : null}
        {tab === "humanoid" ? (
          <>
            <div className="mb-1.5 grid grid-cols-2 gap-1 rounded bg-white/5 p-0.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("geekplus")}
                className={`rounded py-1 transition ${geek ? "bg-cyan-400 text-zinc-950" : "text-zinc-400 hover:text-white"}`}
              >
                Geek+ Fleet
              </button>
              <button
                type="button"
                onClick={() => setMode("st4")}
                className={`rounded py-1 transition ${!geek ? "bg-[#e2582b] text-white" : "text-zinc-400 hover:text-white"}`}
              >
                ST-4 Biped
              </button>
            </div>
            {activeAreas.map((a, i) => {
              const active = i === areaIdx;
              const activeBg = geek ? "bg-cyan-400 font-semibold text-zinc-950" : "bg-[#e2582b] font-semibold text-white";
              const pillBg = active ? (geek ? "bg-zinc-950 text-cyan-400" : "bg-white text-[#e2582b]") : geek ? "bg-cyan-500 text-zinc-950" : "bg-[#e2582b] text-white";
              return (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => setAreaIdx(i)}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] transition ${active ? activeBg : "text-zinc-300 hover:bg-white/10"}`}
                >
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${pillBg}`}>{i + 1}</span>
                  <span className="flex-1 truncate">{a.title}</span>
                  <span className={`text-[9px] uppercase tracking-wider ${active ? (geek ? "text-zinc-800" : "text-white/80") : a.impact === "High" ? (geek ? "text-cyan-300" : "text-[#f08a5d]") : "text-zinc-500"}`}>
                    {a.impact}
                  </span>
                </button>
              );
            })}
          </>
        ) : null}
        {tab === "process" && touring ? (
          <div className="mx-2 mt-2 h-0.5 overflow-hidden rounded bg-white/10">
            <div key={`${stopIdx}-${mode}`} className={`h-full ${geek ? "bg-cyan-400" : "bg-amber-400"}`} style={{ animation: `wh-progress ${TOUR_S}s linear forwards` }} />
          </div>
        ) : null}
        {tab !== "process" ? <p className="px-2 pt-2 text-[10px] leading-snug text-zinc-500">Click a pin in the 3D view or a step in the card to fly to the area it refers to.</p> : null}
      </div>

      {/* bottom-left: the card for the current selection */}
      <div className={`absolute bottom-4 left-4 w-[min(740px,calc(100%-2rem))] ${panels ? "" : "hidden"}`}>
        <div className="max-h-[44vh] overflow-y-auto rounded-lg border border-white/10 bg-zinc-950/88 p-4 backdrop-blur">
          {tab === "process" ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-[family-name:var(--font-display)] text-2xl leading-none tracking-wide text-white">{stop.title}</h2>
                <span className="text-[10px] uppercase tracking-widest text-zinc-500">{shift === "night" ? "night shift" : "day shift"}</span>
              </div>
              {stop.zone ? (
                <div className="mt-1.5">
                  <Where zone={stop.zone} active />
                </div>
              ) : null}
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400">
                {stop.facts.map((f) => (
                  <li key={f.text}>
                    {f.text}
                    <Src id={f.src} />
                  </li>
                ))}
              </ul>
              <div className="mt-3 grid grid-cols-3 gap-2.5 text-[12px] leading-snug">
                <div className={`rounded-md border p-2.5 ${mode === "today" ? "border-amber-400/70 bg-amber-400/10" : "border-white/10 opacity-60"}`}>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Today</div>
                  {stop.today.map((t) => (
                    <p key={t} className="mb-1">{t}</p>
                  ))}
                </div>
                <div className={`rounded-md border p-2.5 ${mode === "st4" ? "border-amber-400/70 bg-amber-400/10" : "border-white/10 opacity-60"}`}>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-amber-300">With ST-4 Biped</div>
                  {stop.st4.map((t) => (
                    <p key={t} className="mb-1">{t}</p>
                  ))}
                </div>
                <div className={`rounded-md border p-2.5 ${mode === "geekplus" ? "border-cyan-400/70 bg-cyan-400/10" : "border-white/10 opacity-60"}`}>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-cyan-300">With Geek+ (Gino 1 + AMRs)</div>
                  {stop.geekplus.map((t) => (
                    <p key={t} className="mb-1">{t}</p>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {tab === "systems" ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-[family-name:var(--font-display)] text-2xl leading-none tracking-wide text-white">{sys.name}</h2>
                <Badge tone={sys.status === "reported" ? "emerald" : "zinc"}>{sys.status === "reported" ? "reported in use" : "typical, inferred"}</Badge>
                <Badge tone="cyan">{sys.geekProduct}</Badge>
              </div>
              <p className="mt-2 text-[12.5px] leading-snug text-zinc-200">
                {sys.summary}
                {sys.src ? <Src id={sys.src} /> : null}
              </p>
              <div className="mt-3 text-[10px] font-bold uppercase tracking-widest text-zinc-500">Features</div>
              <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-[11.5px] text-zinc-300">
                {sys.features.map((f) => (
                  <li key={f} className="flex gap-1.5">
                    <span className="text-amber-400">▸</span>
                    {f}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Process flow · where it happens</div>
                <div className="flex gap-1 text-[11px]">
                  <button type="button" disabled={stepNo <= 0} onClick={() => setStepIdx(stepNo - 1)} className="rounded border border-white/15 px-2 disabled:opacity-30">
                    ◀
                  </button>
                  <button type="button" disabled={stepNo >= sys.steps.length - 1} onClick={() => setStepIdx(stepNo + 1)} className="rounded border border-white/15 px-2 disabled:opacity-30">
                    ▶
                  </button>
                </div>
              </div>
              <ol className="mt-1.5 space-y-1">
                {sys.steps.map((s, i) => (
                  <li key={s.title}>
                    <button
                      type="button"
                      ref={(el) => {
                        if (el && s === step) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
                      }}
                      onClick={() => setStepIdx(i)}
                      className={`flex w-full gap-2.5 rounded-md border p-2 text-left transition ${s === step ? "border-amber-400/70 bg-amber-400/10" : "border-white/5 hover:bg-white/5"}`}
                    >
                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${s === step ? "bg-amber-400 text-zinc-950" : "bg-zinc-800 text-zinc-300"}`}>{i + 1}</span>
                      <span className="flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-[12.5px] font-semibold text-white">{s.title}</span>
                          <Where zone={s.zone} active={s === step} />
                        </span>
                        {s === step ? <span className="mt-0.5 block text-[12px] leading-snug text-zinc-300">{s.detail}</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          ) : null}

          {tab === "humanoid" ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${geek ? "bg-cyan-400 text-zinc-950" : "bg-[#e2582b] text-white"}`}>{areaIdx + 1}</span>
                <h2 className="font-[family-name:var(--font-display)] text-2xl leading-none tracking-wide text-white">{area.title}</h2>
                {area.robotModel ? <Badge tone={geek ? "cyan" : "orange"}>{area.robotModel}</Badge> : null}
                <Badge tone={area.impact === "High" ? (geek ? "amber" : "orange") : "zinc"}>{area.impact} impact</Badge>
              </div>
              <div className="mt-1.5">
                <Where zone={area.zone} active />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 text-[12px] leading-snug">
                <div className={`rounded-md border p-2.5 ${geek ? "border-cyan-400/60 bg-cyan-400/10" : "border-[#e2582b]/60 bg-[#e2582b]/10"}`}>
                  <div className={`mb-1 text-[10px] font-bold uppercase tracking-widest ${geek ? "text-cyan-300" : "text-[#f08a5d]"}`}>{geek ? "Geek+ robot task" : "ST-4 task"}</div>
                  {area.task}
                </div>
                <div className="rounded-md border border-white/10 p-2.5">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Why it helps</div>
                  {area.why}
                </div>
                <div className="rounded-md border border-white/10 p-2.5">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400">People & RMS</div>
                  {area.people}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-400">
                <span>
                  {activeAreas.filter((a) => a.impact === "High").length} high-impact and {activeAreas.filter((a) => a.impact === "Medium").length} medium-impact deployment zones
                </span>
                <span className="flex gap-1">
                  <button type="button" disabled={areaIdx <= 0} onClick={() => setAreaIdx(areaIdx - 1)} className="rounded border border-white/15 px-2 disabled:opacity-30">
                    ◀
                  </button>
                  <button type="button" disabled={areaIdx >= activeAreas.length - 1} onClick={() => setAreaIdx(areaIdx + 1)} className="rounded border border-white/15 px-2 disabled:opacity-30">
                    ▶
                  </button>
                </span>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* right: on the floor now, and the KPI comparison */}
      <div className={`absolute right-4 top-32 w-[410px] ${panels ? "" : "hidden"}`}>
        <div className="rounded-lg border border-white/10 bg-zinc-950/85 p-3 backdrop-blur">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">On the floor now</div>
          <div className="mt-1 grid grid-cols-3 gap-2 text-center">
            <div className="rounded bg-white/5 py-1.5">
              <div className="text-xl font-semibold">{people}</div>
              <div className="text-[10px] text-zinc-400">people</div>
            </div>
            <div className="rounded bg-white/5 py-1.5">
              <div className={`text-xl font-semibold ${geek ? "text-cyan-300" : "text-amber-300"}`}>{robots - charging}</div>
              <div className="text-[10px] text-zinc-400">{geek ? "Gino 1 + M1000" : "ST-4 working"}</div>
            </div>
            <div className="rounded bg-white/5 py-1.5">
              <div className="text-xl font-semibold">{charging}</div>
              <div className="text-[10px] text-zinc-400">{geek ? "3 kW wireless" : "charging"}</div>
            </div>
          </div>
          {geek ? (
            <div className="mt-1.5 rounded bg-cyan-400/10 px-2 py-1 text-center text-[10.5px] text-cyan-200">
              + 8 <strong>Geek+ RS8</strong> RoboShuttles &amp; 1 <strong>Geek+ F-Series</strong> Autonomous Forklift active 24/7
            </div>
          ) : null}
          <div className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Per day · concept model</div>
          <table className="mt-1 w-full text-[11px]">
            <thead>
              <tr className="text-[10px] text-zinc-500">
                <th className="py-1 text-left font-medium" />
                <th className="py-1 text-right font-medium">Today</th>
                <th className="py-1 text-right font-medium text-amber-300">ST-4</th>
                <th className="py-1 text-right font-medium text-cyan-300">Geek+</th>
                <th className="py-1 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {KPIS.map((k) => (
                <tr key={k.label} className="border-t border-white/5">
                  <td className="py-1 pr-2 text-zinc-300">{k.label}</td>
                  <td className={`whitespace-nowrap py-1 pl-1.5 text-right tabular-nums ${mode === "today" ? "font-semibold text-white" : "text-zinc-500"}`}>{k.today}</td>
                  <td className={`whitespace-nowrap py-1 pl-2 text-right tabular-nums ${mode === "st4" ? "font-semibold text-amber-300" : "text-zinc-500"}`}>{k.st4}</td>
                  <td className={`whitespace-nowrap py-1 pl-2 text-right tabular-nums ${mode === "geekplus" ? "font-semibold text-cyan-300" : "text-zinc-500"}`}>{k.geekplus}</td>
                  <td className="py-1 pl-2 text-right text-[10.5px] font-semibold tabular-nums text-emerald-400">{geek ? k.geekDelta : k.delta}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[10px] leading-snug text-zinc-500">{KPI_NOTE}</p>
        </div>
      </div>

      {showSources ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-6" onClick={() => setShowSources(false)}>
          <div className="max-h-full w-full max-w-2xl overflow-auto rounded-lg border border-white/10 bg-zinc-950 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-[family-name:var(--font-display)] text-2xl tracking-wide">Sources</h3>
              <button type="button" onClick={() => setShowSources(false)} className="text-zinc-400 hover:text-white">
                ✕
              </button>
            </div>
            <ol className="mt-3 space-y-3 text-[12.5px]">
              {SRC_IDS.map((id, i) => (
                <li key={id}>
                  <span className="font-semibold text-amber-300">
                    [{i + 1}] {SOURCES[id].label}
                  </span>
                  <p className="mt-0.5 text-zinc-400">{SOURCES[id].note}</p>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-[11px] text-zinc-500">
              Illustrative retail distribution benchmarks alongside Geek+ Robotics product specifications. The building, its layout and the KPI model are a
              concept, not a plan of any company&apos;s site, and the ST-4 is a fictional humanoid compared against Geek+&apos;s warehouse-native Gino 1 and
              AMR portfolio.
            </p>
          </div>
        </div>
      ) : null}
      <style>{`@keyframes wh-progress { from { width: 0% } to { width: 100% } }`}</style>
    </div>
  );
}
