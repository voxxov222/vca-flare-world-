import * as THREE from 'three';
import { CITY_DISTRICTS } from './districts';
import type { Obstacle } from './movement';
import { installSurfaces, type SurfaceLibrary } from './photoreal';

type Solid = Obstacle & { height: number };
type Mass = { x: number; y: number; z: number; w: number; h: number; d: number; yaw: number };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface BlockFootprint {
  x: number;
  z: number;
  radius: number;
  height: number;
}

/** Same placement the scene uses, so the rail can be checked against these footprints. */
export function planBlockFootprints(): BlockFootprint[] {
  const rng = seeded(90210);
  const obstacles: BlockFootprint[] = [];
  const nearAvenue = (x: number, z: number) => CITY_DISTRICTS.some((d) => {
    const dx = d.position[0];
    const dz = d.position[2];
    const len2 = dx * dx + dz * dz;
    if (len2 < 1) return false;
    const t = THREE.MathUtils.clamp((x * dx + z * dz) / len2, 0, 1);
    return Math.hypot(x - t * dx, z - t * dz) < 7.5;
  });
  const crowded = (x: number, z: number, r: number) => {
    if (Math.hypot(x, z) < 34 || Math.hypot(x, z) > 150) return true;
    if (nearAvenue(x, z)) return true;
    if (CITY_DISTRICTS.some((d) => Math.hypot(x - d.position[0], z - d.position[2]) < d.footprintRadius + r + 6)) return true;
    return obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + r + 3);
  };
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2 + 0.11;
    const radius = 58 + (i % 6) * 14 + rng() * 6;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const w = 7 + rng() * 5;
    const depth = 6.5 + rng() * 4;
    const h = 12 + rng() * 22;
    if (crowded(x, z, Math.max(w, depth) * 0.5)) continue;
    const yawRoll = rng();
    const style = rng();
    rng();
    rng();
    rng();
    rng();
    void yawRoll;
    void style;
    obstacles.push({ x, z, radius: Math.max(w, depth) * 0.62, height: h });
  }
  return obstacles;
}

/** Mid-rise blocks between the plaza and the skytrain loop. Instanced, with shared facade materials. */
export function createCityBlocks(scene: THREE.Scene, renderer?: THREE.WebGLRenderer) {
  const root = new THREE.Group();
  root.name = 'Genesis street blocks';
  scene.add(root);
  const rng = seeded(90210);
  const surfaces: SurfaceLibrary | null = renderer ? installSurfaces(renderer) : null;
  const glass = surfaces?.glassFacade ?? new THREE.MeshStandardMaterial({ color: 0x9aa7b0, metalness: 0.7, roughness: 0.2 });
  const brick = surfaces?.brickFacade ?? new THREE.MeshStandardMaterial({ color: 0x8d4d3a, roughness: 0.85 });
  const concrete = surfaces?.concreteFacade ?? new THREE.MeshStandardMaterial({ color: 0xb7b2aa, roughness: 0.9 });
  const metal = surfaces?.metal ?? new THREE.MeshStandardMaterial({ color: 0xb7c0c6, metalness: 0.7, roughness: 0.35 });
  const glassBodies: Mass[] = [];
  const brickBodies: Mass[] = [];
  const concreteBodies: Mass[] = [];
  const roofs: Mass[] = [];
  const equipment: Mass[] = [];
  const obstacles: Solid[] = [];

  const nearAvenue = (x: number, z: number) => CITY_DISTRICTS.some((d) => {
    const dx = d.position[0];
    const dz = d.position[2];
    const len2 = dx * dx + dz * dz;
    if (len2 < 1) return false;
    const t = THREE.MathUtils.clamp((x * dx + z * dz) / len2, 0, 1);
    return Math.hypot(x - t * dx, z - t * dz) < 7.5;
  });
  const crowded = (x: number, z: number, r: number) => {
    if (Math.hypot(x, z) < 34 || Math.hypot(x, z) > 150) return true;
    if (nearAvenue(x, z)) return true;
    if (CITY_DISTRICTS.some((d) => Math.hypot(x - d.position[0], z - d.position[2]) < d.footprintRadius + r + 6)) return true;
    return obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + r + 3);
  };

  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2 + 0.11;
    const radius = 58 + (i % 6) * 14 + rng() * 6;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const w = 7 + rng() * 5;
    const d = 6.5 + rng() * 4;
    const h = 12 + rng() * 22;
    if (crowded(x, z, Math.max(w, d) * 0.5)) continue;
    const yaw = angle + (rng() > 0.5 ? 0.2 : -0.2);
    const style = rng();
    const tower = style < 0.4 ? glassBodies : style < 0.72 ? brickBodies : concreteBodies;
    const podiumH = 3.1 + rng() * 0.8;
    concreteBodies.push({ x, y: podiumH / 2, z, w: w + 1.4, h: podiumH, d: d + 1.4, yaw });
    const lowerH = h * 0.62;
    tower.push({ x, y: podiumH + lowerH / 2, z, w, h: lowerH, d, yaw });
    const upperH = h * 0.3;
    const setback = 0.62 + rng() * 0.12;
    tower.push({ x, y: podiumH + lowerH + upperH / 2, z, w: w * setback, h: upperH, d: d * setback, yaw });
    const top = podiumH + lowerH + upperH;
    roofs.push({ x, y: top + 0.18, z, w: w * setback + 0.35, h: 0.36, d: d * setback + 0.35, yaw });
    if (rng() > 0.35) equipment.push({ x: x + Math.cos(yaw) * w * 0.12, y: top + 0.85, z: z + Math.sin(yaw) * d * 0.08, w: 1.5, h: 1.15, d: 1.2, yaw });
    if (rng() > 0.55) equipment.push({ x: x - Math.cos(yaw) * 0.4, y: top + 1.7, z, w: 0.18, h: 2.4, d: 0.18, yaw });
    obstacles.push({ x, z, radius: Math.max(w, d) * 0.62, height: h });
  }

  const batch = (items: Mass[], material: THREE.Material) => {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, items.length);
    const dummy = new THREE.Object3D();
    items.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.y = item.yaw;
      dummy.scale.set(item.w, item.h, item.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
    return mesh;
  };
  batch(concreteBodies, concrete);
  batch(brickBodies, brick);
  batch(glassBodies, glass);
  batch(roofs, metal);
  batch(equipment, metal);

  function update(_mode: 'day' | 'dusk' | 'night', quality: string) {
    root.visible = quality !== 'low' && quality !== 'mobile';
  }

  return { obstacles, update };
}
