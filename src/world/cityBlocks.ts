import * as THREE from 'three';
import { CITY_DISTRICTS } from './districts';
import type { Obstacle } from './movement';

type Solid = Obstacle & { height: number };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function windowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1c2833';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 18; y < 500; y += 36) {
    for (let x = 14; x < 246; x += 32) {
      const lit = ((x * 13 + y * 7) % 17) > 5;
      ctx.fillStyle = lit ? (y % 72 === 18 ? '#f3e2c2' : '#9fd0e6') : '#0c141c';
      ctx.fillRect(x, y, 22, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, y, 22, 3);
    }
  }
  ctx.strokeStyle = '#8ea0ae';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 506);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Mid-rise blocks between the plaza and the skytrain loop. Instanced, with a shared window map. */
export function createCityBlocks(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'Genesis street blocks';
  scene.add(root);
  const rng = seeded(90210);
  const windows = windowTexture();
  const facade = new THREE.MeshStandardMaterial({
    map: windows,
    roughness: 0.62,
    metalness: 0.42,
    emissive: 0xffe6c4,
    emissiveMap: windows,
    emissiveIntensity: 0.45,
    envMapIntensity: 1.05,
  });
  const podiumMat = new THREE.MeshStandardMaterial({ color: 0x2a333c, roughness: 0.78, metalness: 0.25, envMapIntensity: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x98a4ae, roughness: 0.35, metalness: 0.72, envMapIntensity: 1.1 });
  const bodies: { x: number; y: number; z: number; w: number; h: number; d: number; yaw: number }[] = [];
  const roofs: typeof bodies = [];
  const podiums: typeof bodies = [];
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
    const w = 6 + rng() * 4;
    const d = 6 + rng() * 3.5;
    const h = 9 + rng() * 16;
    if (crowded(x, z, Math.max(w, d) * 0.5)) continue;
    const yaw = angle + (rng() > 0.5 ? 0.15 : -0.15);
    bodies.push({ x, y: h / 2, z, w, h, d, yaw });
    roofs.push({ x, y: h + 0.25, z, w: w + 0.4, h: 0.5, d: d + 0.4, yaw });
    podiums.push({ x, y: 0.35, z, w: w + 1.2, h: 0.7, d: d + 1.2, yaw });
    obstacles.push({ x, z, radius: Math.max(w, d) * 0.55, height: h });
  }

  const batch = (items: typeof bodies, material: THREE.Material) => {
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
  batch(podiums, podiumMat);
  const towers = batch(bodies, facade);
  batch(roofs, roofMat);
  if (towers) towers.castShadow = true;

  function update(mode: 'day' | 'dusk' | 'night', quality: string) {
    facade.emissiveIntensity = mode === 'day' ? 0.08 : mode === 'dusk' ? 0.55 : 1.05;
    root.visible = quality !== 'low';
  }

  return { obstacles, update };
}
