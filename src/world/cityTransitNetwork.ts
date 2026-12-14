import { CITY_DISTRICTS } from './districts';
import { blockFootprints, districtFootprints, type Footprint, type TrackPoint, type TrackSample } from './trackNetwork';

export type LineId = 'sky' | 'street' | 'metro';

export interface TransitStation {
  id: string;
  name: string;
  districtId: string;
  x: number;
  z: number;
  arc: number;
}

export interface TransitLine {
  id: LineId;
  name: string;
  kind: 'sky' | 'ground' | 'subway';
  /** Rail height in metres. */
  y: number;
  /** Height the rider stands at to board. */
  boardY: number;
  color: number;
  stations: TransitStation[];
  samples: TrackSample[];
  length: number;
}

export interface WalkRamp {
  lineId: LineId;
  stationId: string;
  x0: number;
  z0: number;
  y0: number;
  x1: number;
  z1: number;
  y1: number;
  halfWidth: number;
}

export interface WalkPad {
  lineId: LineId;
  stationId: string;
  x: number;
  z: number;
  y: number;
  heading: number;
  halfAlong: number;
  halfRight: number;
}

export interface CityNetwork {
  lines: TransitLine[];
  ramps: WalkRamp[];
  pads: WalkPad[];
}

const STOP_ORDER = ['plaza', 'developer', 'marketplace', 'legal', 'capital', 'innovation', 'flare', 'city-hall'] as const;

interface Anchor {
  id: string;
  name: string;
  districtId: string;
  x: number;
  z: number;
}

function hits(x: number, z: number, footprints: readonly Footprint[], pad: number) {
  return footprints.some((footprint) => Math.hypot(x - footprint.x, z - footprint.z) < footprint.radius + pad);
}

function clearPoint(point: TrackPoint, footprints: readonly Footprint[], pad: number): TrackPoint {
  let x = point.x;
  let z = point.z;
  for (let iter = 0; iter < 16; iter++) {
    let moved = false;
    for (const footprint of footprints) {
      const dx = x - footprint.x;
      const dz = z - footprint.z;
      const dist = Math.hypot(dx, dz);
      const need = footprint.radius + pad;
      if (dist >= need) continue;
      const scale = (need - dist + 0.4) / Math.max(dist, 0.08);
      x += dx * scale;
      z += dz * scale;
      moved = true;
    }
    if (!moved) return { x, z };
  }
  return { x, z };
}

function smoothClosed(points: TrackPoint[]): TrackPoint[] {
  const count = points.length;
  return points.map((point, index) => {
    const prev = points[(index + count - 1) % count];
    const next = points[(index + 1) % count];
    return { x: point.x * 0.5 + (prev.x + next.x) * 0.25, z: point.z * 0.5 + (prev.z + next.z) * 0.25 };
  });
}

function anchorFor(id: string): Anchor {
  if (id === 'plaza') return { id, name: 'Genesis Plaza', districtId: 'plaza', x: 0, z: 11 };
  const district = CITY_DISTRICTS.find((item) => item.id === id) ?? CITY_DISTRICTS[0];
  const len = Math.hypot(district.position[0], district.position[2]) || 1;
  const dist = Math.max(12, len - district.footprintRadius - 5.5);
  return {
    id: district.id,
    name: district.shortName,
    districtId: district.id,
    x: (district.position[0] / len) * dist,
    z: (district.position[2] / len) * dist,
  };
}

function ring(anchors: readonly Anchor[], footprints: readonly Footprint[]): TrackPoint[] {
  const steps = 16;
  const points: TrackPoint[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const b = anchors[(i + 1) % anchors.length];
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const u = t * t * (3 - 2 * t);
      points.push(clearPoint({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }, footprints, 2.3));
    }
  }
  let smoothed = points;
  for (let pass = 0; pass < 5; pass++) {
    smoothed = smoothClosed(smoothed).map((point) => clearPoint(point, footprints, 2.05));
  }
  return smoothed;
}

function buildSamples(points: readonly TrackPoint[], y: number, banked: boolean): { samples: TrackSample[]; length: number } {
  const count = points.length;
  const raw = points.map((point, index) => {
    const prev = points[(index + count - 1) % count];
    const next = points[(index + 1) % count];
    const ax = point.x - prev.x;
    const az = point.z - prev.z;
    const bx = next.x - point.x;
    const bz = next.z - point.z;
    const la = Math.hypot(ax, az) || 1;
    const lb = Math.hypot(bx, bz) || 1;
    const chord = Math.hypot(next.x - prev.x, next.z - prev.z);
    const cross = ax * bz - az * bx;
    const curvature = chord < 1e-4 ? 0 : (2 * cross) / (la * lb * chord);
    return { ...point, heading: Math.atan2(bx, bz), curvature };
  });
  const kept = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const prev = kept[kept.length - 1];
    if (Math.hypot(raw[i].x - prev.x, raw[i].z - prev.z) >= 1.15) kept.push(raw[i]);
  }
  if (kept.length > 2 && Math.hypot(kept[kept.length - 1].x - kept[0].x, kept[kept.length - 1].z - kept[0].z) < 1.15) kept.pop();
  let distance = 0;
  const samples: TrackSample[] = kept.map((sample, index) => {
    const prev = kept[(index + kept.length - 1) % kept.length];
    const next = kept[(index + 1) % kept.length];
    if (index > 0) distance += Math.hypot(sample.x - prev.x, sample.z - prev.z);
    const heading = Math.atan2(next.x - prev.x, next.z - prev.z);
    const bank = banked ? Math.max(-0.08, Math.min(0.08, sample.curvature * 6)) : 0;
    return { x: sample.x, z: sample.z, y, distance, heading, curvature: sample.curvature, bank };
  });
  const first = samples[0];
  const last = samples[samples.length - 1];
  samples.push({ ...first, distance: last.distance + Math.hypot(first.x - last.x, first.z - last.z) });
  return { samples, length: samples[samples.length - 1].distance };
}

function stationsOn(samples: readonly TrackSample[], anchors: readonly Anchor[]): TransitStation[] {
  const stations = anchors.map((anchor) => {
    let best = samples[0];
    let bestDistance = Infinity;
    for (const sample of samples) {
      const distance = (sample.x - anchor.x) ** 2 + (sample.z - anchor.z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = sample;
      }
    }
    return { id: anchor.id, name: anchor.name, districtId: anchor.districtId, x: best.x, z: best.z, arc: best.distance };
  });
  stations.sort((a, b) => a.arc - b.arc);
  return stations;
}

function addLevel(line: TransitLine, side: number, ramps: WalkRamp[], pads: WalkPad[]) {
  for (const station of line.stations) {
    let heading = 0;
    let best = Infinity;
    for (const sample of line.samples) {
      const distance = Math.abs(sample.distance - station.arc);
      if (distance < best) {
        best = distance;
        heading = sample.heading;
      }
    }
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const rx = Math.cos(heading) * side;
    const rz = -Math.sin(heading) * side;
    const px = station.x + rx * 2.8;
    const pz = station.z + rz * 2.8;
    pads.push({
      lineId: line.id,
      stationId: station.id,
      x: px,
      z: pz,
      y: line.boardY,
      heading,
      halfAlong: 6.4,
      halfRight: 1.55,
    });
    if (line.kind === 'ground') continue;
    const along = line.kind === 'sky' ? 1 : -1;
    ramps.push({
      lineId: line.id,
      stationId: station.id,
      x0: px + fx * along * 14,
      z0: pz + fz * along * 14,
      y0: 0,
      x1: px + fx * along * 5.2,
      z1: pz + fz * along * 5.2,
      y1: line.boardY,
      halfWidth: 1.35,
    });
  }
}

/** One shared street loop, drawn at sky, ground, and subway heights. */
export function buildCityNetwork(footprints: readonly Footprint[] = [...districtFootprints(), ...blockFootprints()]): CityNetwork {
  const anchors = STOP_ORDER.map(anchorFor).map((anchor) => {
    const cleared = clearPoint(anchor, footprints, 3);
    return { ...anchor, ...cleared };
  });
  anchors.sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z));
  const flat = buildSamples(ring(anchors, footprints), 0, true);
  const specs: { id: LineId; name: string; kind: TransitLine['kind']; y: number; boardY: number; color: number; side: number }[] = [
    { id: 'sky', name: 'Sky Line', kind: 'sky', y: 8.85, boardY: 9.05, color: 0x38bdf8, side: 1 },
    { id: 'street', name: 'Street Line', kind: 'ground', y: 0.28, boardY: 0.46, color: 0xf59e0b, side: 1 },
    { id: 'metro', name: 'Metro', kind: 'subway', y: -6.2, boardY: -6.02, color: 0xa78bfa, side: -1 },
  ];
  const ramps: WalkRamp[] = [];
  const pads: WalkPad[] = [];
  const lines = specs.map((spec) => {
    const samples = flat.samples.map((sample) => ({ ...sample, y: spec.y, bank: spec.kind === 'sky' ? sample.bank : 0 }));
    const line: TransitLine = {
      id: spec.id,
      name: spec.name,
      kind: spec.kind,
      y: spec.y,
      boardY: spec.boardY,
      color: spec.color,
      stations: stationsOn(samples, anchors),
      samples,
      length: flat.length,
    };
    addLevel(line, spec.side, ramps, pads);
    return line;
  });
  return { lines, ramps, pads };
}

export function rampHeight(ramp: WalkRamp, x: number, z: number): number | null {
  const dx = ramp.x1 - ramp.x0;
  const dz = ramp.z1 - ramp.z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return null;
  const ux = dx / len;
  const uz = dz / len;
  const px = x - ramp.x0;
  const pz = z - ramp.z0;
  const along = px * ux + pz * uz;
  const side = px * uz - pz * ux;
  if (along < -0.35 || along > len + 0.35 || Math.abs(side) > ramp.halfWidth) return null;
  const t = Math.min(1, Math.max(0, along / len));
  return ramp.y0 + (ramp.y1 - ramp.y0) * t;
}

export function onPad(pad: WalkPad, x: number, z: number): boolean {
  const dx = x - pad.x;
  const dz = z - pad.z;
  const along = dx * Math.sin(pad.heading) + dz * Math.cos(pad.heading);
  const right = dx * Math.cos(pad.heading) - dz * Math.sin(pad.heading);
  return Math.abs(along) <= pad.halfAlong && Math.abs(right) <= pad.halfRight;
}

function nearSamples(samples: readonly TrackSample[], x: number, z: number, radius: number) {
  const limit = radius * radius;
  for (let i = 0; i < samples.length; i += 2) {
    const sample = samples[i];
    if ((sample.x - x) ** 2 + (sample.z - z) ** 2 <= limit) return true;
  }
  return false;
}

const CATCH = 1.4;

/** Walkable floor. Street level is 0. Stairs and platforms catch the player only when they are already close. */
export function floorAt(network: CityNetwork, x: number, z: number, y: number): number {
  let best = 0;
  let bestGap = Math.abs(y);
  const consider = (height: number) => {
    const gap = Math.abs(y - height);
    if (gap <= CATCH && gap < bestGap) {
      best = height;
      bestGap = gap;
    }
  };
  for (const ramp of network.ramps) {
    const height = rampHeight(ramp, x, z);
    if (height != null) consider(height);
  }
  for (const pad of network.pads) {
    if (onPad(pad, x, z)) consider(pad.y);
  }
  if (y < -0.75) {
    const metro = network.lines.find((line) => line.id === 'metro');
    if (metro && nearSamples(metro.samples, x, z, 2.55)) {
      const gap = Math.abs(y - metro.boardY);
      if (gap < bestGap + 0.35) best = metro.boardY;
    }
  }
  return best;
}

export function trackHitsBuildings(network: CityNetwork, footprints: readonly Footprint[], pad = 0.55) {
  const samples = network.lines[0]?.samples ?? [];
  return samples.filter((sample) => hits(sample.x, sample.z, footprints, pad));
}
