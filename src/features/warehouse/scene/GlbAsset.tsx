"use client";
import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

export const WAREHOUSE_GLB = {
  forklift: "/warehouse-assets/forklift.glb",
  lorry: "/warehouse-assets/lorry.glb",
  container: "/warehouse-assets/container.glb",
  amrM1000: "/warehouse-assets/amr-m1000.glb",
} as const;

type GlbAssetProps = {
  url: string;
  /** Target world size [x, y, z] AFTER applying rotY */
  size: [number, number, number];
  /** Rotation around Y in radians to align the GLB's forward/length axis */
  rotY?: number;
  position?: [number, number, number];
  envMapIntensity?: number;
};

/**
 * Loads a generated GLB model, rotates it around Y, scales it to exact target [x, y, z] dimensions,
 * centers it on X/Z, and rests its bottom flush at y = 0.
 */
export function GlbAsset({ url, size, rotY = 0, position = [0, 0, 0], envMapIntensity = 1.05 }: GlbAssetProps) {
  const { scene } = useGLTF(url);
  const root = useMemo(() => {
    const wrapper = new THREE.Group();
    const clone = scene.clone(true);
    clone.rotation.set(0, rotY, 0);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const dim = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(dim);
    box.getCenter(center);

    const sx = size[0] / Math.max(1e-4, dim.x);
    const sy = size[1] / Math.max(1e-4, dim.y);
    const sz = size[2] / Math.max(1e-4, dim.z);

    clone.scale.set(sx, sy, sz);
    clone.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);

    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && "envMapIntensity" in m) {
            (m as THREE.MeshStandardMaterial).envMapIntensity = envMapIntensity;
          }
        }
      }
    });

    wrapper.add(clone);
    return wrapper;
  }, [scene, size[0], size[1], size[2], rotY, envMapIntensity]);

  return <primitive object={root} position={position} />;
}

useGLTF.preload(WAREHOUSE_GLB.forklift);
useGLTF.preload(WAREHOUSE_GLB.lorry);
useGLTF.preload(WAREHOUSE_GLB.container);
useGLTF.preload(WAREHOUSE_GLB.amrM1000);
