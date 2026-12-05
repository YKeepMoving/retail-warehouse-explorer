import * as THREE from "three";
import { getBrushedMetalTextures, getConcreteTextures, withRepeat } from "@/features/retro-office/core/proceduralTextures";

// one set of materials for the whole DC; Hermes3D's procedural textures give the floor and steel their surface
let cache: ReturnType<typeof make> | null = null;
const make = () => {
  const concrete = withRepeat(getConcreteTextures(), 14, 9);
  const metal = getBrushedMetalTextures();
  const std = (color: string, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    // the concrete's relief and sheen from Hermes3D's generator; its albedo is too dark for a lit warehouse floor
    floor: std("#c8c6c1", 0.85, 0, {
      roughnessMap: concrete.roughnessMap,
      normalMap: concrete.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
    }),
    yard: std("#7d7f83", 0.95),
    wall: std("#bfc4ca", 0.85),
    wallDark: std("#a9adb3", 0.7),
    steel: std("#7f868f", 0.42, 0.7, { map: metal.map, roughnessMap: metal.roughnessMap, envMapIntensity: 0.6 }),
    rackBlue: std("#2f5f93", 0.5, 0.35),
    rackOrange: std("#d9792b", 0.55, 0.25),
    beltDark: std("#2f3236", 0.8),
    roller: std("#b6bbc1", 0.35, 0.8),
    frame: std("#5d646d", 0.5, 0.55),
    carton: std("#c39a62", 0.85),
    tote: std("#3c6e9f", 0.6),
    toteGrey: std("#6a737d", 0.6),
    storeTote: std("#e1b33b", 0.6),
    pallet: std("#9b7a52", 0.9),
    wrap: std("#e9ebee", 0.35, 0, { transparent: true, opacity: 0.92 }),
    cage: std("#9aa1a8", 0.4, 0.8),
    lorryBox: std("#f1f2f4", 0.5),
    lorryCab: std("#2d5aa0", 0.4, 0.2),
    tyre: std("#1b1c1e", 0.9),
    glass: new THREE.MeshPhysicalMaterial({ color: "#cfe4ef", roughness: 0.08, transmission: 0.0, transparent: true, opacity: 0.28, metalness: 0 }),
    forklift: std("#d6a21e", 0.45, 0.2),
    dark: std("#25282c", 0.6, 0.2),
    amr: std("#e8e9eb", 0.45),
    geekNavy: std("#162b49", 0.38, 0.35),
    geekBlue: std("#1e4b85", 0.42, 0.3),
    geekShell: std("#f2f4f7", 0.35, 0.1),
    geekCyan: new THREE.MeshStandardMaterial({ color: "#00d2ff", emissive: "#00b8e6", emissiveIntensity: 1.5, toneMapped: false }),
    lineYellow: new THREE.MeshBasicMaterial({ color: "#e5c13d", toneMapped: false }),
    lineWhite: new THREE.MeshBasicMaterial({ color: "#f3f3f0", toneMapped: false }),
    lamp: new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fff7e8", emissiveIntensity: 1.2 }),
    lightOn: new THREE.MeshStandardMaterial({ color: "#3ddc84", emissive: "#3ddc84", emissiveIntensity: 1.6, toneMapped: false }),
    lightOff: std("#2f3a33", 0.5),
    screen: new THREE.MeshStandardMaterial({ color: "#0f1a24", emissive: "#3aa0ff", emissiveIntensity: 0.6 }),
  };
};
export const mats = () => (cache ??= make());
export type Mats = ReturnType<typeof make>;
