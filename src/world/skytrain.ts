import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY_DISTRICTS, type CityDistrictMeta } from './districts';
import type { DistrictId } from '../domain/types';
import projects from './projects.json';
import { beginTrip, createRideState, rideStatus, stepRide, type RideEvent } from './skytrainMotion';
import { buildGenesisLoop, GUIDEWAY_Y, type TrackSample } from './trackNetwork';

export const stops = [
  { name: 'Flare Network', category: 'Network', url: 'https://flare.network/' },
  { name: 'HP/Mana Nodes', category: 'Flare infrastructure', url: 'https://flare.builders/validators/NodeID-4YtvwPgc578pqKhHoYtP4VTKVejXg7JBF' },
  ...projects.filter((p) => p.name.replace(/[^a-z0-9]/gi, '').toLowerCase() !== 'hpmananodes').sort((a, b) => a.category.localeCompare(b.category, 'en') || a.name.localeCompare(b.name, 'en')),
];
export const districtOf = (i: number) => i === 1 ? 'Infrastructure Providers' : stops[i].category;
export const districtNames = Array.from(new Set(stops.slice(1).map((_, i) => districtOf(i + 1))));
export const districtColor = (category: string) => new THREE.Color().setHSL((Math.max(0, districtNames.indexOf(category)) * .618 + .48) % 1, .68, .63);

const CATEGORY_DISTRICT: Record<string, DistrictId> = {
  'Infrastructure Providers': 'flare',
  'F-Asset Agents': 'flare',
  DeFi: 'capital',
  NFT: 'marketplace',
  Gaming: 'marketplace',
  Utilities: 'developer',
  Wallets: 'vca-auth',
  Ecosystem: 'innovation',
  Communities: 'city-hall',
  Metaverse: 'hq',
};

/** Which city district a listed stop boards at. The physical line is the Genesis Loop. */
export function districtForStop(index: number): CityDistrictMeta {
  const id = index === 0 ? 'flare' : (CATEGORY_DISTRICT[districtOf(index)] ?? 'flare');
  return CITY_DISTRICTS.find((district) => district.id === id) ?? CITY_DISTRICTS[0];
}

const line = buildGenesisLoop();

export const station = (i: number) => {
  const district = districtForStop(i);
  const stop = line.stations.find((item) => item.districtId === district.id) ?? line.stations[0];
  return new THREE.Vector3(stop.x, GUIDEWAY_Y, stop.z);
};
export const pavilionHeading = (i: number) => {
  const here = station(i);
  return Math.atan2(here.x, here.z);
};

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
  const samples = line.samples;
  const total = Math.max(1, line.length);
  const segments = Math.max(8, samples.length - 1);

  const steel = new THREE.MeshStandardMaterial({ color: 0x536878, metalness: 0.64, roughness: 0.4, envMapIntensity: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb0bac1, metalness: 0.88, roughness: 0.27, envMapIntensity: 1 });
  const transform = new THREE.Object3D();
  const box = new THREE.BoxGeometry();
  const batch = (count: number, material: THREE.MeshStandardMaterial) => {
    const mesh = new THREE.InstancedMesh(box, material, count);
    scene.add(mesh);
    return mesh;
  };
  const sleeperCount = Math.ceil(segments / 2);
  const pillarCount = Math.ceil(segments / 14);
  const tracks = batch(segments, steel);
  const rails = batch(segments * 2, railMat);
  const sleepers = batch(sleeperCount, steel);
  const pillars = batch(pillarCount, steel);
  const decks = batch(line.stations.length, steel);
  const shelters = batch(line.stations.length, steel);
  const strips = batch(line.stations.length, new THREE.MeshStandardMaterial({ color: 0xffdb96, emissive: 0xffb759, emissiveIntensity: 0.55 }));
  tracks.receiveShadow = true;
  rails.receiveShadow = true;
  sleepers.receiveShadow = true;
  decks.receiveShadow = true;
  decks.castShadow = true;
  pillars.castShadow = true;
  const basis = new THREE.Matrix4();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const place = (mesh: THREE.InstancedMesh, index: number, sample: TrackSample, width: number, height: number, depth: number, lift = 0) => {
    forward.set(Math.sin(sample.heading), 0, Math.cos(sample.heading));
    up.set(0, 1, 0).applyAxisAngle(forward, -sample.bank);
    right.crossVectors(up, forward).normalize();
    basis.makeBasis(right, up, forward);
    transform.position.set(sample.x, sample.y + lift, sample.z);
    transform.quaternion.setFromRotationMatrix(basis);
    transform.scale.set(width, height, depth);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  };
  for (let i = 0; i < segments; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const length = Math.max(0.45, Math.hypot(b.x - a.x, b.z - a.z));
    const heading=Math.atan2(b.x-a.x,b.z-a.z);
    const middle:TrackSample={...a,x:(a.x+b.x)/2,z:(a.z+b.z)/2,heading,bank:(a.bank+b.bank)/2};
    // Beam and rails span the actual segment instead of being centered on its start.
    place(tracks, i, middle, 2.15, 0.42, length + .06, -0.28);
    for (const [n, side] of [-0.62, 0.62].entries()) {
      // Offset each endpoint using its own tangent so curved rails meet.
      const ax=a.x+Math.cos(a.heading)*side,az=a.z-Math.sin(a.heading)*side;
      const bx=b.x+Math.cos(b.heading)*side,bz=b.z-Math.sin(b.heading)*side;
      const shifted:TrackSample={...middle,x:(ax+bx)/2,z:(az+bz)/2,heading:Math.atan2(bx-ax,bz-az)};
      place(rails, i * 2 + n, shifted, 0.09, 0.12, Math.hypot(bx-ax,bz-az)+.035, 0.02);
    }
    if (i % 2 === 0) place(sleepers, i >> 1, a, 1.7, 0.08, 0.28, -0.08);
    if (i % 14 === 0) {
      transform.position.set(a.x, a.y / 2, a.z);
      transform.quaternion.identity();
      transform.scale.set(0.55, a.y, 0.7);
      transform.updateMatrix();
      pillars.setMatrixAt(i / 14, transform.matrix);
    }
  }
  line.stations.forEach((stop, i) => {
    const sample = samples.reduce((best, item) => Math.abs(item.distance - stop.arc) < Math.abs(best.distance - stop.arc) ? item : best, samples[0]);
    const side = 2.35;
    const platform: TrackSample = {
      ...sample,
      x: sample.x + Math.cos(sample.heading) * side,
      z: sample.z - Math.sin(sample.heading) * side,
    };
    place(decks, i, platform, 3.4, 0.16, 14, 0.02);
    place(shelters, i, platform, 3.2, 0.12, 12, 2.6);
    place(strips, i, platform, 2.6, 0.04, 0.16, 2.5);
  });
  tracks.computeBoundingSphere();
  rails.computeBoundingSphere();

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
  const rideRight = new THREE.Vector3();
  const rideUp = new THREE.Vector3();
  const rideForward = new THREE.Vector3();
  const rideBasis = new THREE.Matrix4();
  let poseBank = 0;
  let signKey = '';

  function pose(distance: number) {
    const wrapped = ((distance % total) + total) % total;
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].distance < wrapped) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = Math.max(1e-4, b.distance - a.distance);
    const u = THREE.MathUtils.clamp((wrapped - a.distance) / span, 0, 1);
    posePos.set(
      a.x + (b.x - a.x) * u,
      a.y + (b.y - a.y) * u + 0.42,
      a.z + (b.z - a.z) * u,
    );
    const heading = a.heading + Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) * u;
    poseTan.set(Math.sin(heading), 0, Math.cos(heading));
    poseBank = a.bank + (b.bank - a.bank) * u;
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
      const district = districtForStop(stop);
      const platform = line.stations.find((item) => item.districtId === district.id) ?? line.stations[0];
      destinationName = stops[stop]?.name ?? district.shortName;
      if (platform.arc !== goal) {
        goal = platform.arc;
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
      const travel = ahead < -0.15 ? -1 : 1;
      if (Number.isFinite(ahead) && Math.abs(ahead) > 0.15 && state.phase !== 'hold' && state.phase !== 'finished') {
        facing.copy(poseTan).multiplyScalar(travel);
      }
      rideForward.copy(facing);
      rideUp.set(0, 1, 0).applyAxisAngle(rideForward, -poseBank * travel);
      rideRight.crossVectors(rideUp, rideForward).normalize();
      rideBasis.makeBasis(rideRight, rideUp, rideForward);
      train.quaternion.setFromRotationMatrix(rideBasis);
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
      const district = districtForStop(stop);
      return new THREE.Vector3(district.spawnPoint[0], 0, district.spawnPoint[2]);
    },
  };
}
