# Retail Warehouse Explorer — 3D Warehouse Simulator

An interactive 3D retail distribution centre (DC) simulator built with Next.js, Three.js, and React Three Fiber. Explore an end-to-end automated warehouse floor in real time and compare manual operations against bipedal humanoid robotics (**ST-4**) and full-domain **Geek+** warehouse robotics (**Gino 1**, **RS8 RoboShuttle**, **F-Series Autonomous Forklift**, and **M1000 Roll-Cage AMRs**).

![Retail Warehouse Explorer — 3D Warehouse Simulator](docs/screenshots/warehouse-overview.png)

---

## Features

* **Interactive 3D Distribution Centre (`/warehouse`)**: Full 3D warehouse hall with container unloading docks, extendable conveyors, receiving & decant stations, high-bay pallet ASRS with stacker cranes, 9-level AMR mini-load shelving, pick-to-light goods-to-person stations, closed-loop sortation, roll-cage despatch, outbound store lorries, control room, and robot charging bays.
* **Three Automation Modes**:
  * **Today** — Baseline manual edge handling (container unloading, decant, day-shift picking, manual pallet forklift, and roll-cage pushing).
  * **With ST-4** — Fictional bipedal humanoids taking over heavy repetitive lifting at the edges of fixed automation across day and night shifts.
  * **With Geek+** — Warehouse-native **Gino 1** wheeled humanoids (dual 7-DoF arms, 3-finger dexterous hands, 3 kW wireless charging), **RS8 RoboShuttle** mini-load AMRs, **F-Series** autonomous LiDAR forklift, and **M1000** heavy-payload roll-cage AMRs coordinated under **Geek+ RMS / WES**.
* **Three Guided Views**:
  * **Process flow** — 9-stop auto-tour walking through inbound to outbound with camera flights.
  * **Systems** — Deep-dive into WMS/WES/RMS, Pallet ASRS, AMR mini-load, Pick-to-light, Conveyors & sorter, Store despatch, and E-commerce robots with clickable 3D floor pins.
  * **Robot / Geek+ zones** — High- and medium-impact deployment zones pinned directly on the 3D floor.
* **Day & Night Shift + Live KPI Model**: Switch between Day and Night shifts, adjust simulation speed (`0.5×`–`4×`), toggle labels/HUD panels (`H`), and compare daily line hours, cartons unloaded, containers/day, manual carton lifts, and labour hours.

---

## Quick Start

### Prerequisites
* **Node.js 20+**

### Install & Run

```bash
npm install
npm run dev
```

Open **http://localhost:3000** (redirects automatically to **`/warehouse`**).

### Useful URL Parameters

You can link directly to specific views, modes, and shifts:

```text
/warehouse?mode=geekplus&shift=day
/warehouse?mode=st4&shift=night&stop=1&tour=0
/warehouse?tab=systems&sys=2&step=1
/warehouse?tab=humanoid&area=3&mode=geekplus
```

---

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                        # Redirects / to /warehouse
│   └── warehouse/
│       └── page.tsx                    # Client entry point for the 3D simulator
└── features/
    └── warehouse/
        ├── WarehouseScreen.tsx         # HUD, tabs, shift/mode controls, KPI table
        ├── scene/
        │   ├── WarehouseScene.tsx      # Three.js / R3F canvas, lighting, camera
        │   ├── structures.tsx          # Hall, docks, ASRS racking, shelving, lorries
        │   ├── machines.tsx            # Animated cranes, RS8 AMRs, conveyors, sorter
        │   ├── workforce.tsx           # Animated workers, ST-4, Gino 1, M1000
        │   ├── pins.tsx                # Interactive 3D floor pins & zone highlights
        │   └── materials.ts            # Shared PBR materials
        ├── robot/
        │   ├── gino.ts                 # Geek+ Gino 1 & M1000 3D models
        │   ├── robot.js                # ST-4 bipedal humanoid 3D model
        │   ├── kin.js                  # Closed-form inverse kinematics
        │   └── gait.ts                 # Walking gait & task pose solver
        └── sim/
            ├── layout.ts               # Warehouse dimensions, zones & dock coordinates
            ├── actors.ts               # Shift rosters & agent paths/states
            └── content.ts              # Process stops, systems, robot zones & KPI model
```

---

## Scripts

```bash
npm run dev        # Start local development server (port 3000)
npm run build      # Production build
npm run start      # Start production server
npm run typecheck  # Run TypeScript check
```

---

## Credits & License

Built on the Next.js / Three.js foundation from Hermes3D (MIT License — see [LICENSE](LICENSE)). All warehouse layout dimensions, simulation figures, and KPI models are illustrative concepts.
