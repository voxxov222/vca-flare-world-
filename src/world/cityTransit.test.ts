import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockFootprints, districtFootprints } from './trackNetwork.ts';
import { buildCityNetwork, floorAt, rampHeight, trackHitsBuildings } from './cityTransitNetwork.ts';
import { createService, forwardGoal, skipService, stepService } from './cityTransitSchedule.ts';

const footprints = [...districtFootprints(), ...blockFootprints()];
const network = buildCityNetwork(footprints);

test('city transit has an elevated line, a street line, and a subway', () => {
  assert.deepEqual(network.lines.map((line) => line.id), ['sky', 'street', 'metro']);
  assert.equal(network.lines[0].kind, 'sky');
  assert.equal(network.lines[1].kind, 'ground');
  assert.equal(network.lines[2].kind, 'subway');
  assert.ok(network.lines[0].y > 8);
  assert.ok(network.lines[1].y < 1);
  assert.ok(network.lines[2].y < -5);
  for (const line of network.lines) {
    assert.ok(line.length > 80, line.id);
    assert.ok(line.stations.length >= 6, line.id);
    assert.ok(line.stations.some((station) => station.id === 'plaza'));
    assert.ok(line.stations.some((station) => station.id === 'city-hall'));
    assert.ok(line.stations.some((station) => station.id === 'flare'));
  }
});

test('the shared loop stays outside buildings and closes', () => {
  const hits = trackHitsBuildings(network, footprints, 0.45);
  assert.deepEqual(hits.map((hit) => [Math.round(hit.x), Math.round(hit.z)]), []);
  for (const line of network.lines) {
    const first = line.samples[0];
    const last = line.samples[line.samples.length - 1];
    assert.equal(last.x, first.x);
    assert.equal(last.z, first.z);
    assert.equal(last.distance, line.length);
    for (let i = 1; i < line.stations.length; i++) {
      assert.ok(line.stations[i].arc > line.stations[i - 1].arc + 6, line.stations[i].id);
    }
  }
});

test('street level stays on the street, and stairs reach the sky and the metro', () => {
  assert.equal(floorAt(network, 0, 0, 0), 0);
  const sky = network.ramps.find((ramp) => ramp.lineId === 'sky');
  const metro = network.ramps.find((ramp) => ramp.lineId === 'metro');
  assert.ok(sky && metro);
  const midX = (sky.x0 + sky.x1) / 2;
  const midZ = (sky.z0 + sky.z1) / 2;
  const mid = rampHeight(sky, midX, midZ);
  assert.ok(mid != null && mid > 2 && mid < sky.y1);
  assert.ok(Math.abs(floorAt(network, midX, midZ, mid) - mid) < 0.05);
  const lowX = (metro.x0 + metro.x1) / 2;
  const lowZ = (metro.z0 + metro.z1) / 2;
  const low = rampHeight(metro, lowX, lowZ);
  assert.ok(low != null && low < -1);
  assert.ok(floorAt(network, sky.x0, sky.z0, 0) > -0.2);
});

test('a train opens its doors, then accelerates, and skip lands on the chosen station', () => {
  const line = network.lines[0];
  const state = createService(line, 0, 0);
  assert.equal(state.door, 1);
  let moved = false;
  for (let i = 0; i < 60 * 40 && !moved; i++) {
    stepService(state, line, 1 / 60);
    if (state.phase === 'run' && state.velocity > 2) moved = true;
  }
  assert.equal(moved, true);
  const target = line.stations[Math.min(2, line.stations.length - 1)];
  skipService(state, line, line.stations.indexOf(target));
  const here = ((state.distance % line.length) + line.length) % line.length;
  assert.ok(Math.abs(here - target.arc) < 0.8 || Math.abs(here - target.arc - line.length) < 0.8);
  assert.equal(state.door, 1);
  assert.equal(state.velocity, 0);
  const ahead = forwardGoal(target.arc, line.stations[(line.stations.indexOf(target) + 1) % line.stations.length].arc, line.length);
  assert.ok(ahead > target.arc);
});
