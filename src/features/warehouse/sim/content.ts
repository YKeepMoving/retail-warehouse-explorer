// What the page says: reference retail DC concept benchmarks and Geek+ Robotics specifications. Anything not from a
// benchmark source is marked as an estimate. The KPI model is deliberately simple and every input is listed, so the
// numbers can be replaced with a real DC's data.
import type { ZoneKey } from "./layout";

export type SourceId = "dcOps" | "ecomAmr" | "pickBench" | "asrsRamp" | "autoRoi" | "scaleBench" | "geek26";
export const SOURCES: Record<SourceId, { label: string; note: string }> = {
  dcOps: { label: "Retail DC automation benchmark", note: "High-SKU multi-category retail hub combining pallet ASRS, conveyors and sorters, AMR mini-load with pick-to-light, and WMS orchestration to reduce dependence on manual labour for repetitive tasks." },
  ecomAmr: { label: "Goods-to-person e-commerce benchmark", note: "Robotic e-commerce fulfilment using QR-guided rack-to-person AMRs; batch picking increased from ~9 to 28 orders per wave (~2,000 orders/day) while piece-picking and packing remain labour-intensive." },
  pickBench: { label: "Warehouse picking study", note: "Manual picking, packing, and downstream handling are labour-heavy and error-prone, driving adoption of goods-to-person and dexterous robotics." },
  asrsRamp: { label: "ASRS integration benchmark", note: "Steady inbound decant and tote replenishment into the mini-load reduces inventory-flow bottlenecks, reject rates, and store out-of-stocks." },
  autoRoi: { label: "Warehouse automation research", note: "Centralised automated distribution hubs can reduce repetitive labour requirements by 25–40% and improve storage space efficiency by 50–70%." },
  scaleBench: { label: "Multi-store replenishment model", note: "Illustrative high-volume retail network serving 1,000+ stores across 15,000+ active SKUs." },
  geek26: { label: "Geek+ Robotics portfolio & Gino 1 specs (2025–2026)", note: "Gino 1 warehouse-native wheeled humanoid (1.68 m, 63 kg, 1.5 m/s omnidirectional base, dual 7-DoF arms with 3-finger dexterous hands, 50 Ah / 8+ hr battery, 3 kW wireless fast charging, Geek+ Brain VLA); RS8 / RoboShuttle Hyper tote-to-person AMRs (1.5 m/s climb); P800R / PopPick shelf AMRs; F-Series autonomous forklifts; M1000 heavy roll-cage AMRs; RMS & WES software." },
};

export type Cam = { pos: [number, number, number]; target: [number, number, number] };
// a camera that looks at a point from the open front of the hall
export const camOn = (p: [number, number, number], d = 1.45, side: "front" | "back" = "front"): Cam => {
  const s = side === "front" ? 1 : -1;
  return { pos: [p[0] + 7 * d, Math.max(5.5, p[1] + 4.5 * d), p[2] + s * 10 * d], target: [p[0], Math.min(1.2, p[1]), p[2]] };
};

export type Stop = {
  key: string;
  title: string;
  zone: ZoneKey | null;
  cam: Cam;
  today: string[];
  st4: string[];
  geekplus: string[];
  facts: { text: string; src: SourceId }[];
};

export const STOPS: Stop[] = [
  {
    key: "overview",
    title: "The distribution centre",
    zone: null,
    cam: { pos: [3, 40, 52], target: [0, 0, -1] },
    facts: [
      { text: "15,000+ SKUs replenish 1,000+ stores", src: "scaleBench" },
      { text: "Centralised automated distribution hub", src: "dcOps" },
      { text: "ASRS, conveyors, sorters, AMR mini-load, pick-to-light", src: "dcOps" },
      { text: "Geek+ full-domain AMR + Gino 1 humanoid ecosystem", src: "geek26" },
    ],
    today: ["Automation moves goods inside the building, but people still lift every carton at the edges: containers in, decant, roll cages out.", "Lines stop when the day shifts end."],
    st4: ["ST-4 bipedal humanoids take the lifting at the edges of the automation, the jobs fixed machines can't reach.", "People supervise, inspect and handle exceptions, and the lines keep running at night."],
    geekplus: ["Geek+ combines specialized AMRs with warehouse-native Gino 1 wheeled humanoids: RS8 RoboShuttles in the mini-load, F-Series autonomous forklifts on pallets, M1000 AMRs hauling 500 kg roll cages, and Gino 1 handling dexterous picking & decant.", "All fleets coordinate under Geek+ RMS / WES with 3 kW wireless fast charging."],
  },
  {
    key: "inbound",
    title: "1 · Container unloading",
    zone: "inbound",
    cam: { pos: [-21.5, 8.5, 21], target: [-38, 0.8, 5] },
    facts: [{ text: "Goods arrive from manufacturers worldwide", src: "dcOps" }, { text: "Floor-loaded 40 ft containers: ~1,200 cartons each (estimate)", src: "dcOps" }, { text: "Gino 1 wheeled base (0.60 × 0.50 m, 1.5 m/s)", src: "geek26" }],
    today: ["Two people per container lift each carton off the wall onto an extendable conveyor.", "This is the heaviest, hottest manual job in the DC; it stops at the end of the shift."],
    st4: ["Two ST-4s per container work the wall at a steady 240 cartons/h each (estimate), around the clock with 15-minute battery swaps.", "A dock lead watches three doors and clears jams and crushed cartons."],
    geekplus: ["Two Geek+ Gino 1 wheeled humanoids per container glide across flush dock levelers at up to 1.5 m/s, unloading ~280 cartons/h each onto the telescopic conveyor.", "50 Ah batteries (8+ hr runtime) eliminate frequent mid-shift swaps."],
  },
  {
    key: "decant",
    title: "2 · Receiving & decant",
    zone: "decant",
    cam: { pos: [-12.5, 5.2, 16.5], target: [-21.5, 0.8, 4] },
    facts: [{ text: "WMS tracks inventory from receipt", src: "dcOps" }, { text: "Mini-load stores goods in totes", src: "dcOps" }, { text: "Gino 1 dual 7-DoF arms + Geek+ Brain VLA", src: "geek26" }],
    today: ["Each carton is cut open and its contents split into totes for the AMR mini-load, so every carton gets lifted a second time."],
    st4: ["ST-4 decants cartons into totes; a QC inspector samples quality and labels.", "A steadier tote supply into the mini-load means fewer inventory-flow bottlenecks and out-of-stocks."],
    geekplus: ["Gino 1 uses dual 7-DoF force-controlled arms and 3-finger dexterous hands to transfer mixed SKUs into Euro totes while multi-eye RGB cameras inspect barcodes and packaging.", "Feeds the Geek+ RS8 RoboShuttle infeed continuously day and night."],
  },
  {
    key: "pallet",
    title: "3 · Pallet ASRS",
    zone: "pallet",
    cam: { pos: [-21, 15, 4], target: [-1, 3.5, -15] },
    facts: [{ text: "Automated Storage & Retrieval System", src: "dcOps" }, { text: "Space efficiency +50–70% with automation", src: "autoRoi" }, { text: "Geek+ F-Series autonomous LiDAR forklift", src: "geek26" }],
    today: ["Stacker cranes store bulky lines (ladders, buckets, storage boxes) on pallets; a human-driven forklift feeds the infeed on day shift only."],
    st4: ["Unchanged. The cranes already do this well, though the human-driven pallet forklift still stops overnight."],
    geekplus: ["A Geek+ F-Series autonomous forklift replaces the manual day-shift forklift, using 3D LiDAR SLAM to shuttle pallets from the receiving dock to the ASRS infeed 24/7 (including night shift)."],
  },
  {
    key: "miniload",
    title: "4 · AMR mini-load",
    zone: "miniload",
    cam: { pos: [17.5, 6.5, 21.5], target: [6, 0.6, 8] },
    facts: [{ text: "Autonomous mobile robot mini-load", src: "dcOps" }, { text: "Rack-to-person AMRs in e-commerce hubs", src: "ecomAmr" }, { text: "Geek+ RS8 / RoboShuttle Hyper (1.5 m/s climb)", src: "geek26" }],
    today: ["AMRs climb the racks for totes and carry them to the pick stations."],
    st4: ["Unchanged, and AMR output rises because pick stations are now staffed at night."],
    geekplus: ["8 Geek+ RS8 RoboShuttle AMRs climb the 9-level shelving at up to 1.5 m/s, carrying 3 buffered totes per trip + 1 active tray under Geek+ RMS dynamic slotting."],
  },
  {
    key: "pick",
    title: "5 · Pick-to-light",
    zone: "pick",
    cam: { pos: [19.5, 7, 21], target: [12.4, 0.8, 7] },
    facts: [{ text: "Pick-to-light goods-to-person", src: "dcOps" }, { text: "Manual picking is labour-heavy and error-prone", src: "pickBench" }, { text: "Gino 1 3-finger dexterous piece-picking", src: "geek26" }],
    today: ["Four pickers move items from source totes into store totes as the lights call them, on day shifts only."],
    st4: ["By day, two people and two ST-4s; at night, four ST-4s.", "People keep the fiddly and fragile picks because ST-4 has 2-jaw tote grippers."],
    geekplus: ["Unlike ST-4's 2-jaw tote clamps, Geek+ Gino 1 has 3-finger dexterous hands powered by Geek+ Brain VLA to grasp individual irregular SKUs from RS8 source totes and place them into the putwall cells."],
  },
  {
    key: "sort",
    title: "6 · Sortation by store",
    zone: "sort",
    cam: { pos: [15, 11, 27], target: [23, 0.5, 6] },
    facts: [{ text: "Conveyors and sorters link zones", src: "dcOps" }, { text: "Gino 1 exception handling & Geek+ S-Series", src: "geek26" }],
    today: ["The sorter routes store totes to chutes, one per delivery route."],
    st4: ["Unchanged; it runs longer hours because upstream feeds it at night."],
    geekplus: ["A dedicated Gino 1 unit patrols the south recirculation loop 24/7 to clear no-read totes and relieve full chutes, preventing overnight sorter stalls."],
  },
  {
    key: "outbound",
    title: "7 · Roll cages to store lorries",
    zone: "outbound",
    cam: { pos: [25.5, 6.5, 26], target: [34, 1, 6] },
    facts: [{ text: "Integrated warehousing and store replenishment", src: "autoRoi" }, { text: "1,000+ stores to replenish", src: "scaleBench" }, { text: "Geek+ M1000 heavy-payload AMRs (1,000 kg)", src: "geek26" }],
    today: ["People fill roll cages at the chutes and push 300–500 kg cages into each lorry (estimate)."],
    st4: ["ST-4s push cages into the lorries and secure them; a despatch checker scans each load against the store manifest."],
    geekplus: ["Geek+ M1000 under-ride/tugging AMRs (rated up to 1,000 kg) dock onto the 300–500 kg roll cages and haul them smoothly across the dock plates into the store lorries, while a Gino 1 (at night) or checker (by day) scans manifests."],
  },
  {
    key: "fleet",
    title: "8 · Fleet & control",
    zone: "charge",
    cam: { pos: [19, 6.5, -5], target: [27, 1, -17] },
    facts: [{ text: "Automation reduces dependence on repetitive manual labour", src: "dcOps" }, { text: "Labour needs −25–40% with automation", src: "autoRoi" }, { text: "Geek+ RMS / WES & 3 kW wireless charging", src: "geek26" }],
    today: ["Planners and WMS controllers run the day from the control room."],
    st4: ["A fleet supervisor assigns humanoids to whichever line is short.", "ST-4s rotate through hot-swap chargers.", "The night shift runs with one remote supervisor."],
    geekplus: ["Geek+ RMS & WES coordinate Gino 1 humanoids, RS8 RoboShuttles, the F-Series forklift and M1000 AMRs in a single map.", "Gino 1's 50 Ah battery runs 8+ hours and recharges on 3 kW wireless floor pads (only 1 bay needed at a time)."],
  },
];

// ------------------------------------------------------------ the systems the concept DC runs
// status: "reported" = core DC automation subsystem; "typical" = supporting subsystem shown so the flow is complete
export type Step = { title: string; detail: string; zone: ZoneKey; pin: [number, number, number]; cam?: Cam };
export type System = {
  key: string;
  name: string;
  short: string;
  geekProduct: string;
  status: "reported" | "typical";
  src: SourceId | null;
  summary: string;
  features: string[];
  steps: Step[];
};
export const SYSTEMS: System[] = [
  {
    key: "wms",
    name: "Warehouse Management System (WMS) + Geek+ WES / RMS",
    short: "WMS + Geek+ RMS",
    geekProduct: "Geek+ WES & RMS",
    status: "reported",
    src: "dcOps",
    summary: "The DC's system of record paired with Geek+ Warehouse Execution System (WES) and Robot Management System (RMS) to orchestrate multi-agent traffic, dynamic slotting and order waves.",
    features: ["Inventory tracking by location, tote and pallet", "Geek+ RMS multi-robot path planning & deadlock avoidance", "Putaway and dynamic ABC slotting allocation", "Store order release in waves, by delivery route", "Despatch confirmation per lorry and store", "REST/gRPC APIs to ASRS, RS8 RoboShuttle, Gino 1 and sorter controllers"],
    steps: [
      { title: "Receive & check in", detail: "Containers are booked to a door; each carton is scanned against the supplier's advance shipping notice.", zone: "inbound", pin: [-34.5, 3.4, 4] },
      { title: "Decant & create totes", detail: "Each tote's barcode is linked to the SKU and quantity it now holds.", zone: "decant", pin: [-21, 2.8, 4] },
      { title: "Putaway & stock location", detail: "The WMS + Geek+ WES choose a slot in the RS8 mini-load or the pallet ASRS, fastest movers nearest the stations.", zone: "miniload", pin: [-2, 4.6, 13] },
      { title: "Order release", detail: "Store orders are released in waves; totes are called to the pick stations.", zone: "pick", pin: [13.4, 3, 4] },
      { title: "Route to store", detail: "The sorter reads each store tote and sends it to its route's chute.", zone: "sort", pin: [21, 3.4, 15.4] },
      { title: "Despatch", detail: "Each roll cage is hauled by an M1000 AMR and scanned onto its lorry, closing the store order.", zone: "outbound", pin: [33, 3, 6] },
      { title: "Control room", detail: "Planners and Geek+ RMS controllers watch live fleet telemetry, re-plan waves and manage exceptions.", zone: "control", pin: [-28, 3.6, -18.6], cam: camOn([-28, 1, -18.6], 1.1) },
    ],
  },
  {
    key: "asrs",
    name: "Pallet ASRS & Geek+ F-Series Autonomous Forklift",
    short: "Pallet ASRS",
    geekProduct: "Geek+ F-Series & SkyCube",
    status: "reported",
    src: "dcOps",
    summary: "High-bay racking with stacker cranes in each aisle, fed 24/7 in Geek+ mode by a Geek+ F-Series LiDAR SLAM autonomous counterbalance forklift.",
    features: ["10 m high racking, 8 levels, cranes in 2 aisles (concept)", "Geek+ F-Series autonomous forklift feeds the ASRS day & night", "Storage density and space efficiency (+50–70% reported for automation)", "Expandable with Geek+ SkyCube 4-way pallet shuttles"],
    steps: [
      { title: "Pallets arrive", detail: "Palletised loads come in through the pallet door and are checked in.", zone: "palletDock", pin: [-31, 2.6, -11] },
      { title: "Autonomous F-Series to infeed", detail: "A Geek+ F-Series autonomous forklift carries each pallet to the ASRS infeed station 24/7.", zone: "palletDock", pin: [-18, 2.6, -13] },
      { title: "Infeed & profile check", detail: "Size and weight are checked at the infeed before the crane accepts the pallet.", zone: "pallet", pin: [-12.4, 2.8, -11.5], cam: { pos: [-24, 14, 3], target: [-4, 2.5, -14] } },
      { title: "Crane stores the pallet", detail: "The stacker crane runs the aisle and places the pallet in a high-bay slot.", zone: "pallet", pin: [0, 11, -14], cam: { pos: [-22, 16, 5], target: [-2, 5, -14] } },
      { title: "Retrieve for replenishment", detail: "Pallets come back out when the mini-load or a store order needs stock.", zone: "pallet", pin: [-10.5, 3, -16.5], cam: { pos: [-25, 12, 1], target: [-8, 2, -15] } },
    ],
  },
  {
    key: "amr",
    name: "AMR mini-load (Geek+ RS8 RoboShuttle)",
    short: "AMR mini-load",
    geekProduct: "Geek+ RS8 RoboShuttle",
    status: "reported",
    src: "dcOps",
    summary: "High-reach Geek+ RS8 / RoboShuttle Hyper tote-to-person robots that climb narrow-aisle shelving at up to 1.5 m/s, buffer multiple totes on board and present them at pick stations.",
    features: ["Tote shelving 9 levels high (3.78 m in concept; RS8 reaches up to 8–11 m)", "Robots buffer 3 totes on board + 1 on the telescopic lifting tray", "1:10 charge-to-discharge ratio with auto-docking", "Fast movers dynamically slotted nearest the pick stations"],
    steps: [
      { title: "Totes inducted", detail: "Decanted totes ride the tote line to the mini-load infeed.", zone: "decant", pin: [-12.3, 2.8, 4] },
      { title: "RS8 stores the tote", detail: "A Geek+ RS8 RoboShuttle takes the tote into an aisle and lifts it into its slot.", zone: "miniload", pin: [-4, 4.6, 9] },
      { title: "RS8 fetches for an order", detail: "When the WMS releases an order, an RS8 robot collects up to 4 source totes in one trip.", zone: "miniload", pin: [4, 4.6, 17] },
      { title: "Delivered to a station", detail: "The RS8 robot queues at its pick station and presents the tote at ergonomic height.", zone: "pick", pin: [11, 3.2, 10] },
      { title: "Tote returned", detail: "Once picked, the tote goes back to storage, or to decant to be refilled.", zone: "miniload", pin: [8, 3.6, 5] },
    ],
  },
  {
    key: "ptl",
    name: "Pick-to-light stations + Geek+ Gino 1",
    short: "Pick-to-light",
    geekProduct: "Geek+ G2P + Gino 1",
    status: "reported",
    src: "dcOps",
    summary: "Goods-to-person pick stations where putwall lights guide human pickers or Geek+ Gino 1 humanoids (using 3-finger dexterous hands and Geek+ Brain VLA) to place items into store totes.",
    features: ["Paperless and scan-confirmed", "Gino 1 3-finger dexterous hands grasp mixed SKUs", "Fewer wrong-item errors than manual picking", "12 store orders picked in parallel per station"],
    steps: [
      { title: "Source tote presented", detail: "A Geek+ RS8 RoboShuttle presents the source tote at the station.", zone: "pick", pin: [12, 3, 16] },
      { title: "Light calls the put", detail: "A light comes on above a store tote cell and shows the quantity.", zone: "pick", pin: [14.6, 3, 10] },
      { title: "Dexterous pick & confirm", detail: "The picker or Gino 1 places the items into the store tote and confirms.", zone: "pick", pin: [13.4, 3, 4] },
      { title: "Full store tote out", detail: "A completed store tote goes onto the outfeed to the sorter.", zone: "pick", pin: [17, 2.4, 11.5] },
    ],
  },
  {
    key: "conveyor",
    name: "Conveyors & sorter",
    short: "Conveyors & sorter",
    geekProduct: "Geek+ S-Series & Gino 1",
    status: "reported",
    src: "dcOps",
    summary: "Conveyors link every stage, and a loop sorter routes each store tote to its delivery route chute while a Geek+ Gino 1 clears recirculation exceptions.",
    features: ["Extendable conveyor into each container", "Tote lines from decant to the mini-load", "Barcode scanner arch on the sorter", "Gino 1 clears no-read & recirculating totes on the south loop", "Expandable with Geek+ S-Series sorting AMRs"],
    steps: [
      { title: "Extendable conveyor", detail: "Reaches into the container so cartons go onto the line at the wall.", zone: "inbound", pin: [-35, 2.6, 12] },
      { title: "Tote line", detail: "Carries decanted totes from the decant tables into the mini-load.", zone: "decant", pin: [-16, 2.4, -4] },
      { title: "Station outfeeds", detail: "Take completed store totes from the pick stations to the sorter.", zone: "pick", pin: [16.5, 2.4, -0.5] },
      { title: "Scan & sort", detail: "The scanner arch reads each tote, and the sorter diverts it to its route chute.", zone: "sort", pin: [21, 3.4, 15.4] },
      { title: "Chute to roll cage", detail: "Totes slide down the chute into the route's roll cage.", zone: "sort", pin: [28, 2.6, 4] },
    ],
  },
  {
    key: "replen",
    name: "Store replenishment & Geek+ M1000 despatch",
    short: "Store despatch",
    geekProduct: "Geek+ M1000 AMR",
    status: "typical",
    src: "autoRoi",
    summary: "Roll cages filled at the route chutes are towed into store delivery lorries by heavy-duty Geek+ M1000 under-ride AMRs (rated to 1,000 kg) and verified by despatch scanners.",
    features: ["Roll cages (300–500 kg) filled per store route", "Geek+ M1000 AMRs dock and haul cages across lorry dock plates", "Despatch scan against the store manifest by human or Gino 1", "Empty totes and cages returned from stores"],
    steps: [
      { title: "Cage fills at the chute", detail: "Each route's cage fills with store totes from the sorter.", zone: "outbound", pin: [30, 2.8, 9] },
      { title: "Despatch check", detail: "The cage is scanned against the route's store manifest.", zone: "outbound", pin: [32.2, 3, -2] },
      { title: "M1000 loads the lorry", detail: "Geek+ M1000 AMRs haul full roll cages into the lorry in delivery-stop order.", zone: "outbound", pin: [39, 3.6, 6], cam: { pos: [28, 7, 20], target: [38, 1, 6] } },
      { title: "Returns", detail: "Empty totes and cages come back from the stores for reuse.", zone: "outbound", pin: [33, 2.6, -10] },
    ],
  },
  {
    key: "ecom",
    name: "Rack-to-person e-commerce robots (Geek+ P-Series)",
    short: "E-commerce robots",
    geekProduct: "Geek+ P800R & PopPick",
    status: "reported",
    src: "ecomAmr",
    summary: "Used in dedicated e-commerce fulfilment hubs: QR-guided Geek+ P-Series shelf-to-person AMRs lift entire mobile storage racks and bring them to packing stations.",
    features: ["Geek+ P500R / P800R AMRs navigate by floor QR codes", "Batch picking rose from 9 to 28 orders (+200% efficiency)", "Up to 2,000 online orders a day across 20,000+ SKUs", "Upgradeable with PopPick workstations and Gino 1 piece-picking"],
    steps: [{ title: "Separate e-commerce hub", detail: "Uses QR-guided shelf-to-person AMRs; the nearest equivalent in this hall is the Geek+ RS8 RoboShuttle mini-load.", zone: "miniload", pin: [6, 4.6, 1] }],
  },
];

// ------------------------------------------------------------ where ST-4 humanoids help
export type Impact = "High" | "Medium";
export type HumanoidArea = { key: string; title: string; robotModel?: string; zone: ZoneKey; pin: [number, number, number]; impact: Impact; task: string; why: string; people: string; cam?: Cam };
export const HUMANOID_AREAS: HumanoidArea[] = [
  { key: "unload", title: "Container unloading", robotModel: "ST-4 Biped", zone: "inbound", pin: [-38, 3.6, 4], impact: "High", task: "Lift cartons off a floor-loaded container wall onto the extendable conveyor.", why: "The heaviest, hottest manual job. Mixed carton sizes defeat fixed unloaders, and the dock can run around the clock.", people: "A dock lead oversees three doors and clears damaged or crushed cartons.", cam: { pos: [-21.5, 8.5, 21], target: [-38, 0.8, 5] } },
  { key: "decant", title: "Decant to totes", robotModel: "ST-4 Biped", zone: "decant", pin: [-20.5, 2.8, 12], impact: "High", task: "Open cartons and split their contents into totes for the mini-load.", why: "Every carton gets lifted a second time here. A steadier tote supply into the mini-load means fewer out-of-stocks.", people: "QC inspectors sample quality, labels and damage." },
  { key: "night-pick", title: "Night pick-to-light", robotModel: "ST-4 Biped", zone: "pick", pin: [13.4, 3, 10], impact: "Medium", task: "Staff pick stations overnight on the pick-to-light prompts.", why: "Stations sit idle at night today; overnight picking lifts the output of the existing AMR fleet without adding robots.", people: "People keep the fragile and fiddly picks on day shift." },
  { key: "cages", title: "Roll-cage loading", robotModel: "ST-4 Biped", zone: "outbound", pin: [33.4, 3, 9], impact: "High", task: "Push 300–500 kg roll cages from the chutes into store lorries and secure them.", why: "Repetitive heavy pushing, and the job peaks before the store delivery windows.", people: "A despatch checker scans each load against the manifest." },
  { key: "exceptions", title: "Sorter exceptions & recirculation", robotModel: "ST-4 Biped", zone: "sort", pin: [26.5, 2.6, -6], impact: "Medium", task: "Clear no-read totes, re-induct recirculating totes and relieve full chutes.", why: "Exceptions stop flow at night when no one is near the sorter.", people: "Maintenance handles mechanical faults." },
  { key: "pallets", title: "Mixed-pallet breakdown", robotModel: "ST-4 Biped", zone: "palletDock", pin: [-28, 2.6, -11], impact: "Medium", task: "Break down mixed pallets into cartons for decant, and re-wrap partial pallets.", why: "Manual breakdown is done by whoever is free, in bursts as pallets arrive.", people: "Forklift drivers keep moving the full pallets." },
  { key: "returns", title: "Empty tote & cage returns", robotModel: "ST-4 Biped", zone: "outbound", pin: [33, 2.6, -10], impact: "Medium", task: "De-stack returned totes, sort them by type and stage empty cages at the chutes.", why: "Low-value repetitive work that piles up after lorries return.", people: "Supervisors flag damaged equipment for repair." },
  { key: "swap", title: "Battery swap & fleet staging", robotModel: "ST-4 Biped", zone: "charge", pin: [27, 3, -17.5], impact: "Medium", task: "ST-4s rotate through 15-minute pack swaps and wait here for re-assignment.", why: "Hot-swapping keeps 22 of every 24 hours productive.", people: "A fleet supervisor assigns robots to whichever line is short.", cam: { pos: [19, 6.5, -5], target: [27, 1, -17] } },
];

// ------------------------------------------------------------ where Geek+ (Gino 1 + RS8 + F-Series + M1000) deploys
export const GEEKPLUS_AREAS: HumanoidArea[] = [
  { key: "geek-decant", title: "Dexterous decant & vision QC", robotModel: "Geek+ Gino 1", zone: "decant", pin: [-20.5, 2.8, 12], impact: "High", task: "Gino 1 uses dual 7-DoF force-controlled arms, 3-finger dexterous hands and stereo RGB vision to decant cartons into Euro totes.", why: "Flat industrial concrete favors Gino 1's omnidirectional wheeled base, while 3-finger hands handle mixed SKU geometries.", people: "Day QC lead reviews flagged damaged cartons and supplier exceptions." },
  { key: "geek-pick", title: "24/7 G2P piece-picking", robotModel: "Geek+ Gino 1", zone: "pick", pin: [13.4, 3, 10], impact: "High", task: "Pick individual SKUs from RS8 source totes into 12-cell putwalls guided by Geek+ Brain VLA and WES prompts.", why: "Unlike ST-4's 2-jaw tote handle clamps, Gino 1's 3-finger dexterous hands grasp individual items directly.", people: "Two human pickers handle oversized/fragile items on day shift; 4 Gino 1s run overnight." },
  { key: "geek-rs8", title: "High-speed tote mini-load", robotModel: "Geek+ RS8 RoboShuttle", zone: "miniload", pin: [4, 4.6, 13], impact: "High", task: "8 RS8 RoboShuttle AMRs climb the 9-level shelving at 1.5 m/s, buffering 3 totes on board + 1 on the lift mast.", why: "25% faster cycle speed and 1:10 charge-to-discharge ratio eliminate pick-station starvation.", people: "Managed automatically by Geek+ RMS traffic and dynamic slotting." },
  { key: "geek-cages", title: "Heavy roll-cage lorry loading", robotModel: "Geek+ M1000 AMR", zone: "outbound", pin: [33.4, 3, 9], impact: "High", task: "M1000 under-ride AMRs (1,000 kg payload) latch onto 300–500 kg roll cages at the chutes and haul them into store lorries.", why: "Solves the traction limit of a 63 kg humanoid pushing a 500 kg roll cage across steel dock leveler plates.", people: "Despatch checker (day) or Gino 1 (night) scans manifests at the dock door." },
  { key: "geek-unload", title: "Container unloading on flush docks", robotModel: "Geek+ Gino 1", zone: "inbound", pin: [-38, 3.6, 4], impact: "High", task: "Two Gino 1 wheeled humanoids per container glide at 1.5 m/s to transfer cartons (~280 cartons/h each) onto telescopic conveyors.", why: "Wheeled omnidirectional transit is faster and more energy-efficient than bipedal stepping when dock levelers are flush.", people: "Dock lead oversees three container doors and clears dunnage or crushed boxes.", cam: { pos: [-21.5, 8.5, 21], target: [-38, 0.8, 5] } },
  { key: "geek-fseries", title: "24/7 autonomous pallet infeed", robotModel: "Geek+ F-Series Forklift", zone: "palletDock", pin: [-18, 2.6, -13], impact: "High", task: "Unmanned 3D LiDAR SLAM counterbalance forklift shuttles pallets from the receiving dock to the ASRS infeed day and night.", why: "Closes a bottleneck in the baseline DC where the human-driven pallet forklift stops at night.", people: "Dock supervisor checks inbound pallet ASNs on day shift." },
  { key: "geek-sort", title: "Sorter recirculation & exceptions", robotModel: "Geek+ Gino 1", zone: "sort", pin: [23.5, 2.6, -6.5], impact: "Medium", task: "Gino 1 patrols the south sorter loop to re-label no-read totes and clear full chutes.", why: "Keeps the closed-loop sorter running unattended through the night shift.", people: "Maintenance technicians handle mechanical conveyor servicing." },
  { key: "geek-charge", title: "3 kW wireless fast charging & RMS", robotModel: "Gino 1 + Geek+ RMS", zone: "charge", pin: [27, 3, -17.5], impact: "Medium", task: "Gino 1's 50 Ah battery delivers 8+ hours of runtime and docks autonomously on 3 kW wireless induction floor pads.", why: "1:10 charge ratio keeps 23 of every 24 hours productive with only 1 active charger bay.", people: "Geek+ RMS / WES supervisor monitors all four robot families from the control room.", cam: { pos: [19, 6.5, -5], target: [27, 1, -17] } },
];

// ------------------------------------------------------------ KPI model, per day, for this concept DC
export const ASSUME = {
  hoursToday: 16, // two day shifts
  hoursSt4: 22, // 24 h less 15-min battery swaps and a maintenance window
  hoursGeek: 23, // 8+ hr 50 Ah battery + 3 kW wireless fast charging (1:10 ratio)
  personCtnH: 300, // cartons/h per person unloading (estimate)
  robotCtnH: 240, // cartons/h per ST-4 bipedal humanoid unloading (estimate)
  geekCtnH: 280, // cartons/h per Geek+ Gino 1 wheeled humanoid unloading (faster wheeled base + 7-DoF arms)
  docks: 3,
  perDock: 2,
  ctnPerContainer: 1200,
  pickers: 4,
  exceptionShare: 0.05, // share of cartons a person still lifts with humanoids (jams, damage)
};
const A = ASSUME;
const unloadToday = A.docks * A.perDock * A.personCtnH * A.hoursToday;
const unloadSt4 = A.docks * A.perDock * A.robotCtnH * A.hoursSt4;
const unloadGeek = A.docks * A.perDock * A.geekCtnH * A.hoursGeek;
export type Kpi = { label: string; today: string; st4: string; geekplus: string; delta: string; geekDelta: string; good: boolean };
export const KPIS: Kpi[] = [
  { label: "Line hours / day", today: `${A.hoursToday} h`, st4: `${A.hoursSt4} h`, geekplus: `${A.hoursGeek} h`, delta: `+${Math.round((A.hoursSt4 / A.hoursToday - 1) * 100)}%`, geekDelta: `+${Math.round((A.hoursGeek / A.hoursToday - 1) * 100)}%`, good: true },
  { label: "Cartons unloaded / day", today: unloadToday.toLocaleString(), st4: unloadSt4.toLocaleString(), geekplus: unloadGeek.toLocaleString(), delta: `+${Math.round((unloadSt4 / unloadToday - 1) * 100)}%`, geekDelta: `+${Math.round((unloadGeek / unloadToday - 1) * 100)}%`, good: true },
  { label: "Containers / day", today: (unloadToday / A.ctnPerContainer).toFixed(0), st4: (unloadSt4 / A.ctnPerContainer).toFixed(1), geekplus: (unloadGeek / A.ctnPerContainer).toFixed(1), delta: `+${(unloadSt4 / A.ctnPerContainer - unloadToday / A.ctnPerContainer).toFixed(1)}`, geekDelta: `+${(unloadGeek / A.ctnPerContainer - unloadToday / A.ctnPerContainer).toFixed(1)}`, good: true },
  { label: "Pallet ASRS infeed h / day", today: "16 h", st4: "16 h", geekplus: "23 h (F-Series)", delta: "0%", geekDelta: "+44%", good: true },
  { label: "Carton lifts by people / day", today: (unloadToday * 2).toLocaleString(), st4: Math.round(unloadSt4 * 2 * A.exceptionShare).toLocaleString(), geekplus: Math.round(unloadGeek * 2 * 0.03).toLocaleString(), delta: "−95%", geekDelta: "−96%", good: true },
  { label: "Repetitive-handling labour h / day", today: "256 h", st4: "32 h", geekplus: "24 h", delta: "−88%", geekDelta: "−91%", good: true },
  { label: "Night pick-station hours", today: "0 h", st4: "32 h", geekplus: "36 h", delta: "new", geekDelta: "new", good: true },
];
export const KPI_NOTE =
  "Illustrative model for this concept DC (3 container doors, 4 pick stations, 3 cage lines). Geek+ combines Gino 1 wheeled humanoids (280 cartons/h, 8+ hr battery), RS8 RoboShuttles (+25% cycle speed), an F-Series autonomous forklift (24/7 pallet infeed), and M1000 roll-cage AMRs.";
