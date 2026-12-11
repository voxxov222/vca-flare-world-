import { planBlockFootprints } from './cityBlocks';
import { CITY_DISTRICTS, type CityDistrictMeta } from './districts';

export const GUIDEWAY_Y = 8.85;
export const DESIGN_SPEED = 12;
const MAX_BANK = 0.1;
const CLEARANCE = 2.4;
export interface Footprint {
  x: number;
  z: number;
  radius: number;
}

export interface TrackPoint {
  x: number;
  z: number;
}

export interface TrackSample extends TrackPoint {
  y: number;
  distance: number;
  heading: number;
  curvature: number;
  bank: number;
}

export interface TrackStation {
  id: string;
  name: string;
  districtId: string;
  x: number;
  z: number;
  arc: number;
}

export interface TrackLine {
  id: string;
  name: string;
  stationIds: string[];
}

export interface BuiltTrack {
  lines: TrackLine[];
  stations: TrackStation[];
  samples: TrackSample[];
  length: number;
}

/** The same mid-rise footprints the city draws, so the track can stay out of them. */
export function blockFootprints(): Footprint[] {
  return planBlockFootprints().map((block) => ({ x: block.x, z: block.z, radius: block.radius }));
}

export function districtFootprints(): Footprint[] {
  return CITY_DISTRICTS.map((d) => ({ x: d.position[0], z: d.position[2], radius: d.footprintRadius }));
}

function hits(x: number, z: number, footprints: readonly Footprint[], pad: number) {
  return footprints.some((f) => Math.hypot(x - f.x, z - f.z) < f.radius + pad);
}

function platformFor(district: CityDistrictMeta, footprints: readonly Footprint[]): TrackPoint {
  const len = Math.hypot(district.position[0], district.position[2]) || 1;
  const ux = district.position[0] / len;
  const uz = district.position[2] / len;
  for (const extra of [8, 11, 14, 6, 17]) {
    for (const spin of [0, 0.35, -0.35, 0.7, -0.7]) {
      const c = Math.cos(spin);
      const s = Math.sin(spin);
      const dx = ux * c - uz * s;
      const dz = ux * s + uz * c;
      const point = {
        x: district.position[0] + dx * (district.footprintRadius + extra),
        z: district.position[2] + dz * (district.footprintRadius + extra),
      };
      if (!hits(point.x, point.z, footprints, CLEARANCE)) return point;
    }
  }
  return {
    x: district.position[0] + ux * (district.footprintRadius + 8),
    z: district.position[2] + uz * (district.footprintRadius + 8),
  };
}

function clearPoint(point: TrackPoint, footprints: readonly Footprint[], pad: number): TrackPoint {
  let x = point.x;
  let z = point.z;
  for (let iter = 0; iter < 18; iter++) {
    let moved = false;
    for (const footprint of footprints) {
      const dx = x - footprint.x;
      const dz = z - footprint.z;
      const dist = Math.hypot(dx, dz);
      const need = footprint.radius + pad;
      if (dist >= need) continue;
      const scale = (need - dist + 0.45) / Math.max(dist, 0.08);
      x += dx * scale;
      z += dz * scale;
      moved = true;
    }
    if (!moved) return { x, z };
  }
  return { x, z };
}

function smoothClosed(points: TrackPoint[]): TrackPoint[] {
  const n = points.length;
  return points.map((point, index) => {
    const prev = points[(index + n - 1) % n];
    const next = points[(index + 1) % n];
    return { x: point.x * 0.5 + (prev.x + next.x) * 0.25, z: point.z * 0.5 + (prev.z + next.z) * 0.25 };
  });
}

interface RawSample extends TrackPoint {
  heading: number;
  curvature: number;
}

function resample(raw: RawSample[]): TrackSample[] {
  if (raw.length < 2) return [];
  const retained: RawSample[] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const prev = retained[retained.length - 1];
    if (Math.hypot(raw[i].x-prev.x,raw[i].z-prev.z) >= 0.35) retained.push(raw[i]);
  }
  // Avoid a near-zero final edge before explicitly closing the guideway.
  if(retained.length>2 && Math.hypot(retained[retained.length-1].x-retained[0].x,retained[retained.length-1].z-retained[0].z)<0.35) retained.pop();
  let distance=0;
  const samples:TrackSample[]=retained.map((sample,i)=>{
    const prev=retained[(i+retained.length-1)%retained.length];
    const next=retained[(i+1)%retained.length];
    if(i>0)distance+=Math.hypot(sample.x-prev.x,sample.z-prev.z);
    const heading=Math.atan2(next.x-prev.x,next.z-prev.z);
    const bank=Math.max(-MAX_BANK,Math.min(MAX_BANK,sample.curvature*DESIGN_SPEED*DESIGN_SPEED/9.81));
    return {...sample,y:GUIDEWAY_Y,distance,heading,bank};
  });
  const first=samples[0],last=samples[samples.length-1];
  samples.push({...first,distance:last.distance+Math.hypot(first.x-last.x,first.z-last.z)});
  return samples;
}

/** One elevated loop around the districts, eased clear of every building. */
export function buildGenesisLoop(footprints: readonly Footprint[] = [...districtFootprints(), ...blockFootprints()]): BuiltTrack {
  const reach = Math.max(...CITY_DISTRICTS.map((d) => Math.hypot(d.position[0], d.position[2]) + d.footprintRadius + 16), 74);
  const count = 420;
  let points: TrackPoint[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    points.push(clearPoint({ x: Math.sin(angle) * reach, z: Math.cos(angle) * reach }, footprints, CLEARANCE));
  }
  for (const district of CITY_DISTRICTS) {
    const stop = platformFor(district, footprints);
    let nearest = 0;
    let best = Infinity;
    points.forEach((point, index) => {
      const distance = Math.hypot(point.x - stop.x, point.z - stop.z);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    const pocket = 10;
    for (let offset = -pocket; offset <= pocket; offset++) {
      const index = (nearest + offset + count) % count;
      const blend = Math.cos((offset / pocket) * Math.PI) * 0.5 + 0.5;
      points[index] = clearPoint({
        x: points[index].x * (1 - blend * 0.85) + stop.x * blend * 0.85,
        z: points[index].z * (1 - blend * 0.85) + stop.z * blend * 0.85,
      }, footprints, CLEARANCE);
    }
  }
  for (let pass = 0; pass < 8; pass++) {
    points = smoothClosed(points).map((point) => clearPoint(point, footprints, CLEARANCE));
  }
  const raw: RawSample[] = points.map((point, index) => {
    const prev = points[(index + count - 1) % count];
    const next = points[(index + 1) % count];
    const ax = point.x - prev.x;
    const az = point.z - prev.z;
    const bx = next.x - point.x;
    const bz = next.z - point.z;
    const la = Math.hypot(ax, az);
    const lb = Math.hypot(bx, bz);
    const chord = Math.hypot(next.x - prev.x, next.z - prev.z);
    const cross = ax * bz - az * bx;
    const curvature = la * lb * chord < 1e-4 ? 0 : (2 * cross) / (la * lb * chord);
    return { ...point, heading: Math.atan2(bx, bz), curvature };
  });
  for (let pass = 0; pass < 6; pass++) {
    const next = raw.map((sample, index) => {
      const prevK = raw[(index + count - 1) % count].curvature;
      const nextK = raw[(index + 1) % count].curvature;
      return { ...sample, curvature: sample.curvature * 0.5 + prevK * 0.25 + nextK * 0.25 };
    });
    raw.splice(0, raw.length, ...next);
  }
  const samples = resample(raw);
  const length = samples.length ? samples[samples.length - 1].distance : 1;
  const stations: TrackStation[] = [
    { id: 'plaza', name: 'Genesis Plaza', districtId: 'plaza', x: 0, z: 22, arc: 0 },
    ...CITY_DISTRICTS.map((d) => {
      const point = platformFor(d, footprints);
      return { id: d.id, name: d.shortName, districtId: d.id, x: point.x, z: point.z, arc: 0 };
    }),
  ];
  for (const station of stations) {
    let best = samples[0];
    let bestDistance = Infinity;
    for (const sample of samples) {
      const distance = (sample.x - station.x) ** 2 + (sample.z - station.z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = sample;
      }
    }
    station.x = best.x;
    station.z = best.z;
    station.arc = best.distance;
  }
  return {
    lines: [{ id: 'genesis-loop', name: 'Genesis Loop', stationIds: [...stations].sort((a, b) => a.arc - b.arc).map((s) => s.id) }],
    stations,
    samples,
    length,
  };
}

export function trackIntrusions(samples: readonly TrackPoint[], footprints: readonly Footprint[], pad = 0.8) {
  return samples.filter((sample) => hits(sample.x, sample.z, footprints, pad));
}
