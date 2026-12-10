import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITY_DISTRICTS } from './districts.ts';
import { blockFootprints, buildGenesisLoop, districtFootprints, trackIntrusions } from './trackNetwork.ts';

const buildings = [...districtFootprints(), ...blockFootprints()];
const track = buildGenesisLoop(buildings);

test('the genesis loop is one closed line that calls at every district', () => {
  assert.equal(track.lines.length, 1);
  assert.equal(track.lines[0].id, 'genesis-loop');
  assert.ok(track.length > 200);
  assert.ok(track.samples.length > 40);
  for (const district of CITY_DISTRICTS) {
    assert.ok(track.stations.some((station) => station.districtId === district.id), district.id);
  }
  assert.ok(track.stations.some((station) => station.id === 'plaza'));
});

test('the guideway stays outside district and block footprints', () => {
  const hits = trackIntrusions(track.samples, buildings, 0.6);
  assert.deepEqual(hits.map((hit) => [Math.round(hit.x), Math.round(hit.z)]), []);
});

test('each platform sits on the rail and outside its building', () => {
  for (const station of track.stations) {
    const nearest = track.samples.reduce((best, sample) => {
      const distance = Math.hypot(sample.x - station.x, sample.z - station.z);
      return distance < best ? distance : best;
    }, Infinity);
    assert.ok(nearest < 3, `${station.id} is ${nearest.toFixed(1)} m off the rail`);
    if (station.districtId === 'plaza') continue;
    const district = CITY_DISTRICTS.find((item) => item.id === station.districtId);
    assert.ok(district);
    const gap = Math.hypot(station.x - district.position[0], station.z - district.position[2]);
    assert.ok(gap > district.footprintRadius + 1.5, station.id);
  }
});

test('banking follows the curve and stays gentle', () => {
  assert.ok(track.samples.some((sample) => Math.abs(sample.bank) > 0.01));
  for (const sample of track.samples) assert.ok(Math.abs(sample.bank) <= 0.1 + 1e-6);
});
