import * as THREE from "three";
import { getBrushedMetalTextures, getConcreteTextures, withRepeat } from "@/features/retro-office/core/proceduralTextures";

// Lightweight procedural canvas textures (no external downloads) so surfaces have real industrial grain and sheen.
function makeCanvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (g) draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeFloorMap() {
  return makeCanvasTex(
    512,
    (g, s) => {
      // Polished light-grey industrial epoxy concrete with subtle trowel mottling and expansion-joint grid
      g.fillStyle = "#c8c9c6";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2400; i++) {
        const x = (i * 73) % s;
        const y = (i * 197 + Math.floor(i / 7) * 31) % s;
        const r = 4 + (i % 14);
        g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(60,65,72,0.035)";
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      // Subtle concrete slab control joints
      g.strokeStyle = "rgba(80,86,94,0.22)";
      g.lineWidth = 2;
      g.strokeRect(1, 1, s - 2, s - 2);
      g.strokeStyle = "rgba(255,255,255,0.14)";
      g.lineWidth = 1;
      g.strokeRect(3, 3, s - 6, s - 6);
    },
    18,
    11,
  );
}

function makeCladdingMaps() {
  const map = makeCanvasTex(
    256,
    (g, s) => {
      g.fillStyle = "#bcc2ca";
      g.fillRect(0, 0, s, s);
      const ribs = 16;
      const w = s / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * w;
        const grad = g.createLinearGradient(x, 0, x + w, 0);
        grad.addColorStop(0, "#aab1ba");
        grad.addColorStop(0.25, "#ccd2d9");
        grad.addColorStop(0.55, "#c1c7cf");
        grad.addColorStop(0.85, "#9ea6b0");
        grad.addColorStop(1, "#aab1ba");
        g.fillStyle = grad;
        g.fillRect(x, 0, w, s);
      }
      // Horizontal panel seam
      g.fillStyle = "rgba(45,52,60,0.22)";
      g.fillRect(0, s / 2, s, 2);
    },
    10,
    3,
  );
  const bump = makeCanvasTex(
    256,
    (g, s) => {
      const ribs = 16;
      const w = s / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * w;
        const grad = g.createLinearGradient(x, 0, x + w, 0);
        grad.addColorStop(0, "#505050");
        grad.addColorStop(0.3, "#e8e8e8");
        grad.addColorStop(0.65, "#c8c8c8");
        grad.addColorStop(1, "#505050");
        g.fillStyle = grad;
        g.fillRect(x, 0, w, s);
      }
    },
    10,
    3,
    false,
  );
  return { map, bump };
}

function makeCartonMap() {
  return makeCanvasTex(256, (g, s) => {
    g.fillStyle = "#c29860";
    g.fillRect(0, 0, s, s);
    // Kraft cardboard fibre grain
    for (let i = 0; i < 600; i++) {
      const y = (i * 19) % s;
      const x = (i * 47) % s;
      g.fillStyle = i % 2 === 0 ? "rgba(90,58,24,0.08)" : "rgba(245,220,180,0.07)";
      g.fillRect(x, y, 22 + (i % 24), 2);
    }
    // Centre seam & kraft packing tape
    g.fillStyle = "rgba(155,114,62,0.55)";
    g.fillRect(0, s * 0.44, s, s * 0.12);
    g.fillStyle = "rgba(70,45,18,0.28)";
    g.fillRect(0, s * 0.5 - 1, s, 2);
    // Subtle white shipping barcode label
    g.fillStyle = "#eceae3";
    g.fillRect(s * 0.12, s * 0.14, s * 0.28, s * 0.18);
    g.fillStyle = "#2b2d30";
    for (let b = 0; b < 11; b++) {
      g.fillRect(s * 0.15 + b * 5.2, s * 0.18, b % 3 === 0 ? 3 : 1.6, s * 0.09);
    }
  });
}

function makePalletMap() {
  return makeCanvasTex(256, (g, s) => {
    g.fillStyle = "#98754b";
    g.fillRect(0, 0, s, s);
    const planks = 6;
    const h = s / planks;
    for (let i = 0; i < planks; i++) {
      g.fillStyle = i % 2 === 0 ? "#a48155" : "#8f6d45";
      g.fillRect(0, i * h + 2, s, h - 4);
      g.fillStyle = "rgba(42,28,14,0.45)";
      g.fillRect(0, i * h, s, 2);
    }
    for (let i = 0; i < 300; i++) {
      g.fillStyle = "rgba(55,36,16,0.09)";
      g.fillRect((i * 37) % s, (i * 13) % s, 35, 1.5);
    }
  });
}

function makeBeltMap() {
  return makeCanvasTex(
    128,
    (g, s) => {
      g.fillStyle = "#292d32";
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#363b42";
      for (let y = 0; y < s; y += 16) {
        g.fillRect(0, y, s, 4);
      }
    },
    1,
    12,
  );
}

// One set of PBR materials for the whole DC
let cache: ReturnType<typeof make> | null = null;
const make = () => {
  const concrete = withRepeat(getConcreteTextures(), 14, 9);
  const metal = getBrushedMetalTextures();
  const floorMap = makeFloorMap();
  const cladding = makeCladdingMaps();
  const cartonMap = makeCartonMap();
  const palletMap = makePalletMap();
  const beltMap = makeBeltMap();

  const std = (color: string, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.9, ...extra });

  const coat = (color: string, roughness = 0.28, metalness = 0.22, clearcoat = 0.72) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness,
      clearcoat,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.15,
    });

  return {
    // Semi-gloss troweled industrial epoxy concrete with subtle floor reflections
    floor: std("#d2d3cf", 0.46, 0.08, {
      map: floorMap,
      roughnessMap: concrete.roughnessMap,
      normalMap: concrete.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      envMapIntensity: 0.85,
    }),
    yard: std("#6f747b", 0.92, 0.02, {
      roughnessMap: concrete.roughnessMap,
      envMapIntensity: 0.45,
    }),
    wall: std("#c8ced6", 0.62, 0.18, {
      map: cladding.map,
      bumpMap: cladding.bump,
      bumpScale: 0.06,
      envMapIntensity: 0.75,
    }),
    wallDark: std("#9ea5ae", 0.56, 0.25, {
      map: cladding.map,
      bumpMap: cladding.bump,
      bumpScale: 0.08,
      envMapIntensity: 0.8,
    }),
    steel: std("#8a929c", 0.32, 0.82, {
      map: metal.map,
      roughnessMap: metal.roughnessMap,
      envMapIntensity: 1.15,
    }),
    rackBlue: std("#26568a", 0.42, 0.45, { envMapIntensity: 0.95 }),
    rackOrange: std("#e07424", 0.44, 0.32, { envMapIntensity: 0.95 }),
    beltDark: std("#2c3035", 0.78, 0.05, { map: beltMap, envMapIntensity: 0.5 }),
    roller: std("#c4cad1", 0.24, 0.88, { envMapIntensity: 1.25 }),
    frame: std("#525a64", 0.42, 0.65, { envMapIntensity: 0.95 }),
    carton: std("#d4ae78", 0.84, 0.0, { map: cartonMap, envMapIntensity: 0.45 }),
    tote: std("#2f6699", 0.44, 0.05, { envMapIntensity: 0.8 }),
    toteGrey: std("#636c77", 0.48, 0.06, { envMapIntensity: 0.75 }),
    storeTote: std("#e6b635", 0.44, 0.05, { envMapIntensity: 0.8 }),
    pallet: std("#b59062", 0.88, 0.0, { map: palletMap, envMapIntensity: 0.4 }),
    wrap: new THREE.MeshPhysicalMaterial({
      color: "#eef2f6",
      roughness: 0.2,
      metalness: 0,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 1.0,
    }),
    cage: std("#aeb6bf", 0.3, 0.86, { envMapIntensity: 1.2 }),
    lorryBox: coat("#f2f4f7", 0.34, 0.12, 0.45),
    lorryCab: coat("#255399", 0.26, 0.28, 0.8),
    tyre: std("#181a1d", 0.88, 0.04, { envMapIntensity: 0.35 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: "#c5e2f2",
      roughness: 0.06,
      metalness: 0.12,
      clearcoat: 1.0,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.34,
      envMapIntensity: 1.5,
    }),
    forklift: coat("#dfa518", 0.3, 0.25, 0.7),
    dark: std("#22262b", 0.52, 0.28, { envMapIntensity: 0.7 }),
    amr: coat("#eceff3", 0.3, 0.12, 0.65),
    geekNavy: coat("#132744", 0.26, 0.38, 0.78),
    geekBlue: coat("#1b4c8c", 0.28, 0.34, 0.75),
    geekShell: coat("#f5f7fa", 0.24, 0.1, 0.8),
    geekCyan: new THREE.MeshStandardMaterial({
      color: "#18dcff",
      emissive: "#00c8ff",
      emissiveIntensity: 1.85,
      toneMapped: false,
    }),
    lineYellow: new THREE.MeshBasicMaterial({ color: "#e8c53f", toneMapped: false }),
    lineWhite: new THREE.MeshBasicMaterial({ color: "#f4f5f2", toneMapped: false }),
    lamp: new THREE.MeshStandardMaterial({
      color: "#ffffff",
      emissive: "#fff6e5",
      emissiveIntensity: 1.55,
      toneMapped: false,
    }),
    lightOn: new THREE.MeshStandardMaterial({
      color: "#44ea8d",
      emissive: "#32e07e",
      emissiveIntensity: 1.9,
      toneMapped: false,
    }),
    lightOff: std("#2b3630", 0.48, 0.1),
    screen: new THREE.MeshStandardMaterial({
      color: "#0d1a26",
      emissive: "#38a4ff",
      emissiveIntensity: 1.25,
      toneMapped: false,
    }),
  };
};
export const mats = () => (cache ??= make());
export type Mats = ReturnType<typeof make>;
