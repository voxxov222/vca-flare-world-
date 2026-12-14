import * as THREE from 'three';
import { buildCityNetwork, floorAt, onPad, type CityNetwork, type LineId, type TransitLine, type WalkPad } from './cityTransitNetwork';
import { createService, serviceStatus, skipService, stepService, type ServiceState } from './cityTransitSchedule';
import type { RideEvent } from './skytrainMotion';

export interface TransitBand {
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
}

export interface TransitCue {
  kind: 'approach' | 'arrive' | 'doors-open' | 'doors-close';
  stationName: string;
  lineName: string;
}

export interface TransitSnapshotLine {
  id: LineId;
  name: string;
  color: string;
  stations: { id: string; name: string }[];
  stopIndex: number;
  speedKmh: number;
  status: string;
  door: number;
}

export interface TransitSnapshot {
  preview: true;
  ridingLine: LineId | null;
  destinationId: string | null;
  nearby: { lineId: LineId; stationName: string; doorsOpen: boolean } | null;
  lines: TransitSnapshotLine[];
}

export interface TransitLook {
  yaw: number;
  pitch: number;
}

export type TransitQuality = 'mobile' | 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

interface TrainRig {
  line: TransitLine;
  state: ServiceState;
  group: THREE.Group;
  interior: THREE.Group;
  anchor: THREE.Object3D;
  doors: { mesh: THREE.Mesh; baseZ: number; dir: number }[];
  shell: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  sign: THREE.Mesh;
  signCtx: CanvasRenderingContext2D;
  signTex: THREE.CanvasTexture;
  signKey: string;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);

function paintSign(ctx: CanvasRenderingContext2D, title: string, destination: string, status: string) {
  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 8);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(title, 16, 34);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('PREVIEW', 360, 34);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(destination, 16, 78, 480);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(status, 16, 110);
}

function place(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, heading: number) {
  const object = new THREE.Object3D();
  object.position.set(x, y, z);
  object.rotation.y = heading;
  object.scale.set(sx, sy, sz);
  object.updateMatrix();
  mesh.setMatrixAt(index, object.matrix);
}

function lay(scene: THREE.Scene, samples: TransitLine['samples'], material: THREE.Material, yLift: number, sx: number, sy: number, lateral = 0) {
  const count = Math.max(0, samples.length - 1);
  if (!count) return null;
  const mesh = new THREE.InstancedMesh(BOX, material, count);
  mesh.receiveShadow = true;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const length = Math.max(0.4, Math.hypot(b.x - a.x, b.z - a.z));
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    const rx = Math.cos(heading) * lateral;
    const rz = -Math.sin(heading) * lateral;
    place(mesh, i, (a.x + b.x) / 2 + rx, (a.y + b.y) / 2 + yLift, (a.z + b.z) / 2 + rz, sx, sy, length + 0.08, heading);
  }
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return mesh;
}

function stationSign(title: string, name: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 10);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(title, 24, 64);
  ctx.font = 'bold 42px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(name, 24, 130, 460);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Preview service · no fare', 24, 190);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({
    map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.16, roughness: 0.5,
  }));
  return { mesh, texture };
}

function buildTrain(line: TransitLine, shell: THREE.MeshPhysicalMaterial, glass: THREE.MeshPhysicalMaterial): TrainRig {
  const group = new THREE.Group();
  group.name = `VCA ${line.name}`;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.35, 7.2), shell);
  body.position.y = 1.05;
  body.castShadow = true;
  body.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 6.6), shell);
  roof.position.y = 1.78;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 7.22), new THREE.MeshStandardMaterial({
    color: line.color, emissive: line.color, emissiveIntensity: 0.16, roughness: 0.4, metalness: 0.2,
  }));
  stripe.position.y = 1.55;
  const windowMat = glass;
  const windows: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 4.6), windowMat);
    pane.position.set(side * 0.86, 1.25, 0.2);
    windows.push(pane);
  }
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.04), windowMat);
  cab.position.set(0, 1.25, 3.58);
  const interior = new THREE.Group();
  interior.name = `${line.name} interior`;
  interior.visible = false;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 6.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide }));
  floor.position.y = 0.42;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 6.4), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6, side: THREE.DoubleSide }));
  ceiling.position.y = 1.7;
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, side: THREE.DoubleSide });
  for (const z of [-2.2, -0.8, 0.6, 1.8]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.42), seatMat);
    seat.position.set(0, 0.62, z);
    interior.add(seat);
  }
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 4.8), new THREE.MeshStandardMaterial({
    color: 0xfff4dd, emissive: 0xffe2b0, emissiveIntensity: 1.2, roughness: 0.4,
  }));
  lamp.position.y = 1.64;
  interior.add(floor, ceiling, lamp);
  const anchor = new THREE.Object3D();
  anchor.position.set(0.15, 1.45, 1.6);
  interior.add(anchor);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 0.45, roughness: 0.32 });
  const doors: TrainRig['doors'] = [];
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 0.62), doorMat);
      mesh.position.set(side * 0.88, 1.05, dir * 0.36);
      mesh.castShadow = true;
      group.add(mesh);
      doors.push({ mesh, baseZ: mesh.position.z, dir });
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const signCtx = canvas.getContext('2d')!;
  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({
    map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.18, roughness: 0.45,
  }));
  sign.position.set(0, 1.58, 3.35);
  group.add(body, roof, stripe, ...windows, cab, interior, sign);
  return { line, state: createService(line, 0), group, interior, anchor, doors, shell, glass, sign, signCtx, signTex, signKey: '' };
}

function poseTrain(rig: TrainRig) {
  const { samples, length } = rig.line;
  const total = Math.max(length, 0.001);
  const wrapped = ((rig.state.distance % total) + total) % total;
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
  const heading = a.heading + Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) * u;
  const bank = a.bank + (b.bank - a.bank) * u;
  rig.group.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + 0.48, a.z + (b.z - a.z) * u);
  const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
  const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(forward, -bank);
  const right = new THREE.Vector3().crossVectors(up, forward).normalize();
  const basis = new THREE.Matrix4().makeBasis(right, up, forward);
  rig.group.quaternion.setFromRotationMatrix(basis);
  for (const door of rig.doors) door.mesh.position.z = door.baseZ + door.dir * rig.state.door * 0.48;
}

function padFor(network: CityNetwork, lineId: LineId, stationId: string): WalkPad | undefined {
  return network.pads.find((pad) => pad.lineId === lineId && pad.stationId === stationId);
}

export function createCityTransit(scene: THREE.Scene) {
  const network = buildCityNetwork();
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb7b3ab, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b97a3, roughness: 0.34, metalness: 0.82, envMapIntensity: 1 });
  const rail = new THREE.MeshStandardMaterial({ color: 0xd5dde4, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.05 });
  const tunnel = new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.86, metalness: 0.04 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffd89a, emissiveIntensity: 0.35, roughness: 0.45 });
  const bands: TransitBand[] = [];
  const owned: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  for (const line of network.lines) {
    lay(scene, line.samples, line.kind === 'subway' ? tunnel : concrete, line.kind === 'sky' ? -0.35 : -0.08, line.kind === 'subway' ? 4.8 : 2.15, line.kind === 'subway' ? 0.16 : 0.14);
    lay(scene, line.samples, rail, 0.06, 0.07, 0.1, -0.55);
    lay(scene, line.samples, rail, 0.06, 0.07, 0.1, 0.55);
    if (line.kind === 'subway') {
      lay(scene, line.samples, tunnel, 3.05, 4.8, 0.14);
      lay(scene, line.samples, tunnel, 1.45, 0.16, 2.7, -2.25);
      lay(scene, line.samples, tunnel, 1.45, 0.16, 2.7, 2.25);
      lay(scene, line.samples, lampMat, 2.55, 0.35, 0.04);
    }
    if (line.kind === 'sky') {
      const pillars = new THREE.InstancedMesh(BOX, steel, Math.ceil((line.samples.length - 1) / 10));
      pillars.castShadow = true;
      let n = 0;
      for (let i = 0; i < line.samples.length - 1; i += 10) {
        const sample = line.samples[i];
        place(pillars, n, sample.x, sample.y / 2, sample.z, 0.42, sample.y, 0.55, sample.heading);
        bands.push({ x: sample.x, z: sample.z, radius: 0.55, minY: 0, maxY: sample.y });
        n += 1;
      }
      pillars.count = n;
      pillars.computeBoundingSphere();
      scene.add(pillars);
      owned.push(pillars);
    }
  }

  const street = network.lines.find((line) => line.id === 'street') ?? network.lines[0];
  for (const station of street.stations) {
    const sign = stationSign('VCA CITY TRANSIT', station.name);
    if (!sign) continue;
    sign.mesh.position.set(station.x, 2.4, station.z);
    sign.mesh.lookAt(0, 2.4, 0);
    scene.add(sign.mesh);
    textures.push(sign.texture);
    owned.push(sign.mesh);
  }

  for (const ramp of network.ramps) {
    const dx = ramp.x1 - ramp.x0;
    const dy = ramp.y1 - ramp.y0;
    const dz = ramp.z1 - ramp.z0;
    const len = Math.max(0.5, Math.hypot(dx, dy, dz));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(ramp.halfWidth * 2, 0.14, len), concrete);
    mesh.position.set((ramp.x0 + ramp.x1) / 2, (ramp.y0 + ramp.y1) / 2, (ramp.z0 + ramp.z1) / 2);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx, dy, dz).normalize());
    mesh.receiveShadow = true;
    scene.add(mesh);
    owned.push(mesh);
    const entrance = stationSign(ramp.lineId === 'metro' ? 'METRO' : 'SKY LINE', network.lines[0].stations.find((item) => item.id === ramp.stationId)?.name ?? 'Station');
    if (entrance) {
      entrance.mesh.position.set(ramp.x0, 2.15, ramp.z0);
      entrance.mesh.lookAt(0, 2.15, 0);
      scene.add(entrance.mesh);
      textures.push(entrance.texture);
      owned.push(entrance.mesh);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.28), steel);
        const heading = Math.atan2(ramp.x1 - ramp.x0, ramp.z1 - ramp.z0);
        post.position.set(ramp.x0 + Math.cos(heading) * side * 1.15, 1.3, ramp.z0 - Math.sin(heading) * side * 1.15);
        post.castShadow = true;
        scene.add(post);
        owned.push(post);
        bands.push({ x: post.position.x, z: post.position.z, radius: 0.34, minY: 0, maxY: 2.7 });
      }
    }
  }

  for (const pad of network.pads) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(pad.halfRight * 2, 0.12, pad.halfAlong * 2), concrete);
    deck.position.set(pad.x, pad.y - 0.06, pad.z);
    deck.rotation.y = pad.heading;
    deck.receiveShadow = true;
    deck.castShadow = pad.y > 2;
    scene.add(deck);
    owned.push(deck);
    if (pad.y > 2) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(pad.halfRight * 2 + 0.2, 0.08, pad.halfAlong * 2), steel);
      roof.position.set(pad.x, pad.y + 2.7, pad.z);
      roof.rotation.y = pad.heading;
      scene.add(roof);
      owned.push(roof);
    }
  }

  const rigs: TrainRig[] = network.lines.map((line, index) => {
    const shell = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf2, metalness: 0.62, roughness: 0.32, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 1,
    });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xb7d4e2, roughness: 0.08, metalness: 0.04, transparent: true, opacity: 0.38, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false,
    });
    const rig = buildTrain(line, shell, glass);
    rig.state = createService(line, index * 2, index * 0.7);
    poseTrain(rig);
    scene.add(rig.group);
    owned.push(rig.group);
    return rig;
  });

  let riding: LineId | null = null;
  let destinationId: string | null = null;
  let quality: TransitQuality = 'high';
  let wet = false;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();

  function rigById(id: LineId) {
    return rigs.find((rig) => rig.line.id === id) ?? null;
  }

  function currentStation(rig: TrainRig) {
    return rig.line.stations[rig.state.stopIndex] ?? rig.line.stations[0];
  }

  function refreshSign(rig: TrainRig) {
    const station = currentStation(rig);
    const dest = rig.line.stations.find((item) => item.id === destinationId && riding === rig.line.id)?.name ?? station?.name ?? rig.line.name;
    const key = `${dest}|${serviceStatus(rig.state)}|${Math.round(rig.state.velocity)}`;
    if (key === rig.signKey) return;
    rig.signKey = key;
    paintSign(rig.signCtx, rig.line.name.toUpperCase(), dest, serviceStatus(rig.state));
    rig.signTex.needsUpdate = true;
  }

  function applyLook(qualityName: TransitQuality, raining: boolean) {
    quality = qualityName;
    wet = raining;
    const fancy = qualityName === 'ultra' || qualityName === 'cinematic';
    const plain = qualityName === 'mobile' || qualityName === 'low';
    for (const rig of rigs) {
      rig.shell.clearcoat = plain ? 0 : raining ? 0.85 : fancy ? 0.55 : 0.22;
      rig.shell.clearcoatRoughness = raining ? 0.08 : 0.38;
      rig.shell.roughness = raining ? 0.18 : 0.32;
      // Transmission (true see-through glass) blows the night picture out to white once bloom is on.
      // Reflective, slightly transparent glass keeps the carriage readable on every preset.
      rig.glass.transmission = 0;
      rig.glass.opacity = plain ? 0.78 : fancy ? 0.3 : 0.42;
      rig.glass.transparent = true;
      rig.glass.depthWrite = false;
      rig.glass.roughness = fancy ? 0.04 : 0.08;
      rig.glass.metalness = fancy ? 0.22 : 0.04;
      rig.glass.envMapIntensity = fancy ? 1.55 : 1.05;
      rig.group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = !plain;
      });
    }
    concrete.roughness = raining ? 0.28 : 0.72;
    rail.roughness = raining ? 0.12 : 0.28;
    rail.metalness = raining ? 1 : 0.9;
  }

  function doorsOpen(state: ServiceState) {
    return state.door > 0.82 && (state.phase === 'finished' || state.phase === 'hold' || state.phase === 'board-hold' || state.phase === 'open');
  }

  function nearestBoard(x: number, y: number, z: number) {
    let best: { rig: TrainRig; distance: number } | null = null;
    for (const rig of rigs) {
      if (!doorsOpen(rig.state)) continue;
      const distance = Math.hypot(rig.group.position.x - x, rig.group.position.z - z);
      const vertical = Math.abs(rig.line.boardY - y);
      if (distance > 4.2 || vertical > 1.7) continue;
      if (!best || distance < best.distance) best = { rig, distance };
    }
    return best?.rig ?? null;
  }

  applyLook('high', false);

  return {
    network,
    bands,
    floorAt(x: number, z: number, y: number) {
      return floorAt(network, x, z, y);
    },
    applyQuality(next: TransitQuality) {
      if (next !== quality) applyLook(next, wet);
    },
    setWet(raining: boolean) {
      if (raining !== wet) applyLook(quality, raining);
    },
    ridingLine() {
      return riding;
    },
    nearby(x: number, y: number, z: number) {
      const rig = nearestBoard(x, y, z);
      if (!rig) return null;
      const station = currentStation(rig);
      return { lineId: rig.line.id, stationName: station?.name ?? rig.line.name, doorsOpen: true };
    },
    board(x: number, y: number, z: number) {
      if (riding) return false;
      const rig = nearestBoard(x, y, z);
      if (!rig) return false;
      riding = rig.line.id;
      rig.interior.visible = true;
      return true;
    },
    choose(stationId: string) {
      destinationId = stationId;
    },
    alightSpot() {
      if (!riding) return null;
      const rig = rigById(riding);
      if (!rig) return null;
      const station = currentStation(rig);
      const pad = station ? padFor(network, rig.line.id, station.id) : undefined;
      if (!pad) return { x: station?.x ?? 0, y: 0, z: station?.z ?? 0 };
      return { x: pad.x, y: pad.y, z: pad.z };
    },
    canStepOff() {
      if (!riding) return false;
      const rig = rigById(riding);
      if (!rig || rig.state.door <= 0.82) return false;
      const phase = rig.state.phase;
      return phase === 'finished' || phase === 'hold' || phase === 'open';
    },
    leave() {
      const spot = this.alightSpot();
      if (riding) {
        const rig = rigById(riding);
        if (rig) rig.interior.visible = false;
      }
      riding = null;
      destinationId = null;
      return spot;
    },
    snapshot(): TransitSnapshot {
      return {
        preview: true,
        ridingLine: riding,
        destinationId,
        nearby: null,
        lines: rigs.map((rig) => ({
          id: rig.line.id,
          name: rig.line.name,
          color: '#' + rig.line.color.toString(16).padStart(6, '0'),
          stations: rig.line.stations.map((station) => ({ id: station.id, name: station.name })),
          stopIndex: rig.state.stopIndex,
          speedKmh: Math.round(rig.state.velocity * 3.6),
          status: serviceStatus(rig.state),
          door: rig.state.door,
        })),
      };
    },
    step(dt: number, view?: { camera: THREE.PerspectiveCamera; skip: boolean; look: TransitLook }) {
      const cues: TransitCue[] = [];
      let arrived = false;
      let focus: { x: number; y: number; z: number } | null = null;
      for (const rig of rigs) {
        const skipThis = Boolean(view?.skip && riding === rig.line.id);
        let events: RideEvent[] = [];
        if (skipThis) {
          const chosen = rig.line.stations.findIndex((station) => station.id === destinationId);
          const index = chosen >= 0 ? chosen : rig.state.stopIndex;
          events = skipService(rig.state, rig.line, index);
          arrived = true;
        } else {
          events = stepService(rig.state, rig.line, dt);
        }
        poseTrain(rig);
        refreshSign(rig);
        if (riding === rig.line.id) {
          const station = currentStation(rig);
          for (const event of events) {
            if (event === 'approach' || event === 'arrive' || event === 'doors-open' || event === 'doors-close') {
              cues.push({ kind: event, stationName: station?.name ?? rig.line.name, lineName: rig.line.name });
            }
          }
          if (events.includes('complete') && destinationId && station?.id === destinationId) arrived = true;
          rig.interior.visible = true;
          focus = { x: rig.group.position.x, y: rig.group.position.y, z: rig.group.position.z };
          if (view && !arrived) {
            rig.anchor.updateWorldMatrix(true, false);
            rig.anchor.getWorldPosition(eye);
            const yaw = THREE.MathUtils.clamp(view.look.yaw, -1.15, 1.15);
            const pitch = THREE.MathUtils.clamp(view.look.pitch, -0.55, 0.42);
            look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
            look.applyQuaternion(rig.group.quaternion);
            view.camera.position.copy(eye);
            view.camera.lookAt(eye.x + look.x * 6, eye.y + look.y * 6, eye.z + look.z * 6);
          }
        } else if (!riding) {
          rig.interior.visible = false;
        }
      }
      return { cues, arrived, riding, focus, speed: riding ? (rigById(riding)?.state.velocity ?? 0) : 0 };
    },
    standingOn(lineId: LineId, x: number, z: number) {
      return network.pads.some((pad) => pad.lineId === lineId && onPad(pad, x, z));
    },
    dispose() {
      for (const texture of textures) texture.dispose();
      for (const rig of rigs) rig.signTex.dispose();
      for (const object of owned) {
        object.removeFromParent();
        object.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.geometry.dispose();
        });
      }
      concrete.dispose();
      steel.dispose();
      rail.dispose();
      tunnel.dispose();
      lampMat.dispose();
      for (const rig of rigs) {
        rig.shell.dispose();
        rig.glass.dispose();
      }
    },
  };
}
