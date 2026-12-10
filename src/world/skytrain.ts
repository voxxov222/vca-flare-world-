import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import projects from './projects.json';
import { beginTrip, createRideState, rideStatus, stepRide, type RideEvent } from './skytrainMotion';

export const stops = [
  { name: 'Flare Network', category: 'Network', url: 'https://flare.network/' },
  { name: 'HP/Mana Nodes', category: 'Flare infrastructure', url: 'https://flare.builders/validators/NodeID-4YtvwPgc578pqKhHoYtP4VTKVejXg7JBF' },
  ...projects.filter((p) => p.name.replace(/[^a-z0-9]/gi, '').toLowerCase() !== 'hpmananodes').sort((a, b) => a.category.localeCompare(b.category, 'en') || a.name.localeCompare(b.name, 'en')),
];
export const districtOf = (i: number) => i === 1 ? 'Infrastructure Providers' : stops[i].category;
export const districtNames = Array.from(new Set(stops.slice(1).map((_, i) => districtOf(i + 1))));
export const districtColor = (category: string) => new THREE.Color().setHSL((Math.max(0, districtNames.indexOf(category)) * .618 + .48) % 1, .68, .63);
const locations: THREE.Vector3[] = [new THREE.Vector3(0, 9, -14)];
for (const [k, name] of districtNames.entries()) {
  const ids = stops.map((_, i) => i).filter((i) => i > 0 && districtOf(i) === name);
  const heading = 2 * Math.PI * k / districtNames.length;
  const columns = Math.ceil(Math.sqrt(ids.length)), rows = Math.ceil(ids.length / columns);
  ids.forEach((id, n) => {
    const row = Math.floor(n / columns), column = row % 2 ? columns - 1 - n % columns : n % columns;
    const across = (column - (columns - 1) / 2) * 10.6, outward = 173 + (row - (rows - 1) / 2) * 12;
    locations[id] = new THREE.Vector3(Math.cos(heading) * across + Math.sin(heading) * outward, 9, Math.sin(heading) * across - Math.cos(heading) * outward);
  });
}
export const station = (i: number) => locations[i].clone();
export const pavilionHeading = (i: number) => districtNames.indexOf(districtOf(i)) * Math.PI * 2 / districtNames.length;

const CAN_W = 1.72;
const CAN_H = 2.15;
const CAN_L = 7.2;

export interface CabLook {
  yaw: number;
  pitch: number;
}

function pushedBox(list: THREE.BufferGeometry[], x: number, y: number, z: number, w: number, h: number, d: number) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  list.push(geometry);
}

function merged(list: THREE.BufferGeometry[], material: THREE.Material) {
  const geometry = mergeGeometries(list, false);
  list.forEach((entry) => entry.dispose());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function paintSign(ctx: CanvasRenderingContext2D, destination: string, speed: number, status: string) {
  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 8);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('VCA SKYTRAIN', 16, 32);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(status.toUpperCase(), 250, 32);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(destination, 16, 78, 470);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`${Math.round(speed * 3.6)} km/h along the guideway`, 16, 108);
}

export function createSkytrain(scene: THREE.Scene) {
  const points = [new THREE.Vector3(0, 9, 14), ...stops.map((_, i) => station(i))];
  points.splice(2, 0, new THREE.Vector3(18, 9, -20), new THREE.Vector3(18, 9, -47));
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.12);
  curve.arcLengthDivisions = Math.min(2000, Math.max(400, points.length * 2));
  const total = Math.max(1, curve.getLength());
  const segments = Math.max(8, Math.ceil(total / 6));
  const samples: { p: THREE.Vector3; t: THREE.Vector3; d: number }[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const tangent = curve.getTangentAt(u);
    if (tangent.lengthSq() < 1e-8) tangent.set(0, 0, 1);
    else tangent.normalize();
    samples.push({ p: curve.getPointAt(u), t: tangent, d: u * total });
  }
  const pointArc = points.map((point) => {
    let best = 0;
    let bestDistance = Infinity;
    for (const sample of samples) {
      const distance = sample.p.distanceToSquared(point);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = sample.d;
      }
    }
    return best;
  });
  pointArc[0] = 0;
  for (let i = 1; i < pointArc.length; i++) {
    if (pointArc[i] < pointArc[i - 1] + 0.35) pointArc[i] = pointArc[i - 1] + 0.35;
  }

  const steel = new THREE.MeshStandardMaterial({ color: 0x536878, metalness: 0.64, roughness: 0.4, envMapIntensity: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb0bac1, metalness: 0.88, roughness: 0.27, envMapIntensity: 1 });
  const transform = new THREE.Object3D();
  const box = new THREE.BoxGeometry();
  const batch = (count: number, material: THREE.MeshStandardMaterial) => {
    const mesh = new THREE.InstancedMesh(box, material, count);
    scene.add(mesh);
    return mesh;
  };
  const tracks = batch(segments, steel);
  const rails = batch(segments * 2, railMat);
  const shelters = batch(stops.length, steel);
  const posts = batch(stops.length * 2, steel);
  const strips = batch(stops.length, new THREE.MeshStandardMaterial({ color: 0xffdb96, emissive: 0xffb759, emissiveIntensity: 0.8 }));
  const decks = batch(points.length, steel);
  const pillars = batch(points.length, steel);
  const facades = batch(stops.length - 1, new THREE.MeshStandardMaterial({ metalness: 0.38, roughness: 0.35, envMapIntensity: 0.85 }));
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 256;
  wallCanvas.height = 384;
  const pen = wallCanvas.getContext('2d')!;
  pen.fillStyle = '#aaa49b';
  pen.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 10000; i++) {
    pen.fillStyle = i % 2 ? 'rgba(22,19,17,.12)' : 'rgba(255,255,244,.14)';
    pen.fillRect((i * 117 + i * i) % 256, (i * 173 + Math.floor(i / 17)) % 384, 1, 2);
  }
  for (let y = 0; y < 384; y += 48) {
    pen.fillStyle = '#716e68';
    pen.fillRect(0, y, 256, 2);
    for (let x = 8; x < 256; x += 32) {
      pen.fillStyle = '#504e4b';
      pen.fillRect(x, y + 7, 24, 31);
      const glass = pen.createLinearGradient(0, y + 8, 0, y + 35);
      glass.addColorStop(0, '#a7bcc6');
      glass.addColorStop(0.48, '#657d89');
      glass.addColorStop(0.52, '#41565f');
      glass.addColorStop(1, '#52656e');
      pen.fillStyle = glass;
      pen.fillRect(x + 2, y + 8, 20, 26);
      pen.fillStyle = '#b7b4ac';
      pen.fillRect(x, y + 36, 24, 2);
    }
  }
  const walls = new THREE.CanvasTexture(wallCanvas);
  walls.colorSpace = THREE.SRGBColorSpace;
  facades.material.map = walls;
  facades.material.bumpMap = walls;
  facades.material.bumpScale = 0.055;
  facades.receiveShadow = true;
  facades.castShadow = true;
  decks.receiveShadow = true;
  decks.castShadow = true;
  pillars.castShadow = true;
  tracks.receiveShadow = true;
  rails.receiveShadow = true;
  const roofs = batch(stops.length - 1, steel);
  const set = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) => {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.y = angle;
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
  };
  for (let i = 0; i < segments; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const length = Math.max(0.25, a.p.distanceTo(b.p));
    const angle = Math.atan2(b.p.x - a.p.x, b.p.z - a.p.z);
    const x = (a.p.x + b.p.x) / 2;
    const y = (a.p.y + b.p.y) / 2;
    const z = (a.p.z + b.p.z) / 2;
    set(tracks, i, x, y - 0.32, z, 1.85, 0.36, length, angle);
    for (const [n, side] of [-0.62, 0.62].entries()) {
      set(rails, i * 2 + n, x + Math.cos(angle) * side, y - 0.08, z - Math.sin(angle) * side, 0.1, 0.12, length, angle);
    }
  }
  tracks.computeBoundingSphere();
  rails.computeBoundingSphere();
  points.forEach((p, i) => {
    set(decks, i, p.x, 8.55, p.z, 5.2, 0.48, 5.2);
    set(pillars, i, p.x + 1.7, 4.3, p.z, 0.55, 8.5, 0.8);
  });
  stops.slice(1).forEach((_, i) => {
    const p = station(i + 1);
    const angle = pavilionHeading(i + 1);
    const x = p.x + Math.sin(angle) * 4.6, z = p.z - Math.cos(angle) * 4.6;
    const height = 6 + (i * 7 % 11);
    set(facades, i, x, height / 2, z, 6, height, 4, -angle);
    facades.setColorAt(i, districtColor(districtOf(i + 1)).lerp(new THREE.Color(0xa3a6ac), 0.62));
    set(roofs, i, x, height, z, 6.5, 0.36, 4.5, -angle);
  });
  stops.forEach((_, i) => {
    const p = station(i), angle = i ? pavilionHeading(i) : 0;
    const sideX = Math.sin(angle), sideZ = -Math.cos(angle);
    const x = p.x + sideX * 2.8, z = p.z + sideZ * 2.8;
    set(shelters, i, x, 11.85, z, 4.8, 0.18, 2, -angle);
    set(strips, i, x, 11.73, z, 4.3, 0.05, 0.12, -angle);
    for (let n = 0; n < 2; n++) set(posts, i * 2 + n, x + Math.cos(angle) * (n ? 1.9 : -1.9), 10.2, z + Math.sin(angle) * (n ? 1.9 : -1.9), 0.13, 3.2, 0.13);
  });

  const train = new THREE.Group();
  train.name = 'VCA skytrain';
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xd5dde4, metalness: 0.35, roughness: 0.45, envMapIntensity: 0.8, side: THREE.FrontSide });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.72, metalness: 0.08 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc5ced6, metalness: 0.82, roughness: 0.28, envMapIntensity: 1.1 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffe2b0, emissiveIntensity: 1.4, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb7d4e2, roughness: 0.08, metalness: 0.04, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 0.4, roughness: 0.32, envMapIntensity: 0.9 });
  const shell: THREE.BufferGeometry[] = [];
  const seats: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];
  const lamps: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  pushedBox(shell, 0, 0.05, 0, CAN_W, 0.1, CAN_L);
  pushedBox(shell, 0, CAN_H - 0.05, 0, CAN_W, 0.1, CAN_L);
  pushedBox(shell, 0, 1.05, -CAN_L / 2 + 0.05, CAN_W, 2, 0.08);
  for (const side of [-1, 1]) {
    const x = side * (CAN_W / 2 - 0.03);
    for (const z of [-2.35, 2.35]) pushedBox(shell, x, 0.42, z, 0.06, 0.7, 1.7);
    pushedBox(shell, x, 1.92, 0, 0.06, 0.42, CAN_L - 0.2);
    pushedBox(shell, x, 1.15, -1.15, 0.06, 1.5, 0.12);
    pushedBox(shell, x, 1.15, 1.15, 0.06, 1.5, 0.12);
    for (const z of [-2.4, 2.4]) pushedBox(glass, x, 1.25, z, 0.02, 0.7, 1.35);
    for (let n = 0; n < 3; n++) {
      const z = -2.5 + n * 1.15;
      pushedBox(seats, side * 0.48, 0.48, z, 0.42, 0.1, 0.42);
      pushedBox(seats, side * 0.66, 0.78, z, 0.08, 0.48, 0.42);
    }
  }
  pushedBox(shell, -0.55, 1.15, CAN_L / 2 - 0.08, 0.28, 1.5, 0.08);
  pushedBox(shell, 0.55, 1.15, CAN_L / 2 - 0.08, 0.28, 1.5, 0.08);
  pushedBox(shell, 0, 1.95, CAN_L / 2 - 0.08, 1.4, 0.28, 0.08);
  pushedBox(shell, 0, 0.48, CAN_L / 2 - 0.08, 1.4, 0.4, 0.08);
  pushedBox(glass, 0, 1.28, CAN_L / 2 - 0.05, 1.05, 0.78, 0.02);
  for (const z of [-1.6, 0, 1.3]) pushedBox(metal, 0, 1.1, z, 0.06, 1.9, 0.06);
  pushedBox(metal, 0, 1.92, 0, 0.05, 0.05, 5.2);
  for (const z of [-2.2, -0.4, 1.4, 2.6]) pushedBox(lamps, 0, CAN_H - 0.16, z, 0.7, 0.04, 0.18);

  const interior = new THREE.Group();
  interior.name = 'Skytrain cab interior';
  interior.add(merged(shell, shellMat), merged(seats, seatMat), merged(metal, metalMat), merged(lamps, lightMat), merged(glass, glassMat));
  const panels: { mesh: THREE.Mesh; baseZ: number; dir: number; travel: number }[] = [];
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.55, 0.62), doorMat);
      mesh.position.set(side * (CAN_W / 2 - 0.02), 1.05, dir * 0.34);
      interior.add(mesh);
      panels.push({ mesh, baseZ: mesh.position.z, dir, travel: 0.48 });
    }
  }
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const signCtx = signCanvas.getContext('2d')!;
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.29), new THREE.MeshStandardMaterial({
    map: signTexture, emissive: 0xffffff, emissiveMap: signTexture, emissiveIntensity: 0.65, roughness: 0.45,
  }));
  sign.position.set(0, 1.72, CAN_L / 2 - 0.18);
  sign.rotation.y = Math.PI;
  interior.add(sign);
  const cabAnchor = new THREE.Object3D();
  cabAnchor.position.set(0.32, 1.46, 2.05);
  interior.add(cabAnchor);
  train.add(interior);

  const outerPanels: { mesh: THREE.Mesh; baseZ: number; dir: number }[] = [];
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.7), doorMat);
      mesh.position.set(side * 1.02, 1.15, dir * 0.4);
      mesh.castShadow = true;
      train.add(mesh);
      outerPanels.push({ mesh, baseZ: mesh.position.z, dir });
    }
  }

  function fitInterior(size: THREE.Vector3, floor: number) {
    const length = THREE.MathUtils.clamp(size.z * 0.46, 3.2, 8);
    const width = THREE.MathUtils.clamp(size.x * 0.58, 1.2, 1.9);
    const height = THREE.MathUtils.clamp(size.y * 0.62, 1.4, 2.05);
    interior.scale.set(width / CAN_W, height / CAN_H, length / CAN_L);
    interior.position.set(0, floor + 0.04, size.z * 0.2);
    const side = size.x / 2 + 0.04;
    const along = size.z * 0.18;
    outerPanels.forEach((panel, index) => {
      const dir = index % 2 === 0 ? -1 : 1;
      panel.mesh.position.x = (index < 2 ? -1 : 1) * side;
      panel.mesh.position.y = Math.min(1.25, size.y * 0.4);
      panel.baseZ = along + dir * 0.34;
      panel.mesh.position.z = panel.baseZ;
    });
  }
  fitInterior(new THREE.Vector3(1.95, 1.9, 5.3), 0.06);
  interior.visible = false;

  const placeholderMat = new THREE.MeshStandardMaterial({ color: 0xc2cdd8, metalness: 0.45, roughness: 0.3, side: THREE.FrontSide });
  const placeholder = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 5.2), placeholderMat);
  placeholder.position.y = 0.95;
  placeholder.castShadow = true;
  train.add(placeholder);
  let nose = 2.7;
  let railActive = true;
  new GLTFLoader().load('/world-assets/light-rail.glb', ({ scene: model }) => {
    if (!railActive) {
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
        }
      });
      return;
    }
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    if (size.x > size.z) model.rotation.y = Math.PI / 2;
    bounds.setFromObject(model);
    bounds.getSize(size);
    model.scale.setScalar(2.15 / Math.max(0.1, size.x));
    bounds.setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -bounds.min.y + 0.04, -center.z);
    bounds.setFromObject(model);
    bounds.getSize(size);
    nose = (bounds.max.z - bounds.min.z) / 2 + 0.2;
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material.side = THREE.FrontSide;
        if ('envMapIntensity' in material) material.envMapIntensity = 1.15;
      }
    });
    placeholder.visible = false;
    train.add(model);
    fitInterior(size, bounds.min.y + 0.05);
  }, undefined, () => {});

  scene.add(train);
  const state = createRideState();
  let goal = Number.NaN;
  let destinationName = stops[0].name;
  const queue: RideEvent[] = [];
  const posePos = new THREE.Vector3();
  const poseTan = new THREE.Vector3();
  const facing = new THREE.Vector3(0, 0, 1);
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  let signKey = '';

  function pose(distance: number) {
    const d = THREE.MathUtils.clamp(distance, 0, total);
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].d < d) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = Math.max(1e-4, b.d - a.d);
    const u = THREE.MathUtils.clamp((d - a.d) / span, 0, 1);
    posePos.lerpVectors(a.p, b.p, u);
    poseTan.lerpVectors(a.t, b.t, u);
    if (poseTan.lengthSq() < 1e-8) poseTan.set(0, 0, 1);
    else poseTan.normalize();
  }

  function refreshSign() {
    const key = `${destinationName}|${rideStatus(state)}|${Math.round(state.velocity)}|${state.door > 0.5 ? 1 : 0}`;
    if (key === signKey) return;
    signKey = key;
    paintSign(signCtx, destinationName, state.velocity, rideStatus(state));
    signTexture.needsUpdate = true;
  }

  pose(0);
  train.position.copy(posePos);

  return {
    board(stop: number) {
      const index = stop === 0 ? 1 : stop + 3;
      const next = pointArc[Math.max(0, Math.min(pointArc.length - 1, index))] ?? 0;
      destinationName = stops[stop]?.name ?? 'the next stop';
      if (next !== goal) {
        goal = next;
        beginTrip(state);
      }
    },
    dispose() {
      railActive = false;
      signTexture.dispose();
    },
    get speed() { return state.velocity; },
    get door() { return state.door; },
    get phase() { return state.phase; },
    get status() { return rideStatus(state); },
    get destination() { return destinationName; },
    get position() { return train.position; },
    get object() { return train; },
    consume() {
      const events = queue.splice(0, queue.length);
      return events;
    },
    step(dt: number, camera: THREE.PerspectiveCamera, skip: boolean, cab: boolean, lookInput: CabLook) {
      if (!Number.isFinite(goal)) return false;
      queue.push(...stepRide(state, dt, goal, skip));
      pose(state.distance);
      train.position.copy(posePos);
      const ahead = goal - state.distance;
      if (Number.isFinite(ahead) && Math.abs(ahead) > 0.15 && state.phase !== 'hold' && state.phase !== 'finished') {
        facing.copy(poseTan);
        if (ahead < 0) facing.negate();
      }
      train.rotation.y = Math.atan2(facing.x, facing.z);
      interior.visible = cab;
      for (const panel of panels) panel.mesh.position.z = panel.baseZ + panel.dir * state.door * panel.travel;
      for (const panel of outerPanels) {
        panel.mesh.visible = !cab;
        panel.mesh.position.z = panel.baseZ + panel.dir * state.door * 0.55;
      }
      refreshSign();
      const nextFov = cab ? 70 : 60;
      if (camera.fov !== nextFov) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
      if (cab) {
        cabAnchor.updateWorldMatrix(true, false);
        cabAnchor.getWorldPosition(eye);
        const yaw = THREE.MathUtils.clamp(lookInput.yaw, -1.15, 1.15);
        const pitch = THREE.MathUtils.clamp(lookInput.pitch, -0.55, 0.42);
        look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
        look.applyQuaternion(train.quaternion);
        camera.position.copy(eye);
        camera.lookAt(eye.x + look.x * 6, eye.y + look.y * 6, eye.z + look.z * 6);
      } else {
        const back = nose + 6.5;
        const side = 2.4;
        eye.set(train.position.x - facing.x * back + facing.z * side, train.position.y + 3.5, train.position.z - facing.z * back - facing.x * side);
        const chaseGap = camera.position.distanceTo(eye);
        camera.position.lerp(eye, chaseGap > 30 ? 1 : 1 - Math.exp(-5.5 * dt));
        camera.lookAt(train.position.x + facing.x * 3, train.position.y + 1.3, train.position.z + facing.z * 3);
      }
      return queue.includes('complete');
    },
    exit(stop: number) {
      const p = station(stop);
      return p.set(p.x - 1, 0, p.z);
    },
  };
}
