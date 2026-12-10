import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beginTrip, createRideState, rideStatus, stepRide } from './skytrainMotion.ts';

function run(goal: number, seconds: number, skip = false) {
  const state = createRideState();
  beginTrip(state);
  const events: string[] = [];
  const frames = Math.ceil(seconds * 60);
  for (let i = 0; i < frames; i++) events.push(...stepRide(state, 1 / 60, goal, skip && i === 0));
  return { state, events };
}

test('doors open and close before the train leaves the platform', () => {
  const state = createRideState();
  beginTrip(state);
  let opened = false;
  for (let i = 0; i < 180; i++) {
    const events = stepRide(state, 1 / 60, 200, false);
    if (events.includes('doors-open')) opened = true;
    if (state.phase === 'board-open' || state.phase === 'board-hold') assert.equal(state.distance, 0);
    if (events.includes('doors-close')) {
      assert.equal(opened, true);
      assert.equal(state.door, 0);
      assert.equal(state.phase, 'run');
      return;
    }
  }
  assert.fail('doors did not finish the boarding cycle');
});

test('train reaches cruise speed, brakes, and finishes with the doors open', () => {
  const { state, events } = run(220, 50);
  assert.equal(state.phase, 'finished');
  assert.ok(Math.abs(state.distance - 220) < 1e-6);
  assert.equal(state.door, 1);
  assert.equal(state.velocity, 0);
  assert.ok(events.includes('approach'));
  assert.ok(events.includes('arrive'));
  assert.ok(events.includes('complete'));
  assert.equal(rideStatus(state), 'Arrived');
  const approachAt = events.indexOf('approach');
  const arriveAt = events.indexOf('arrive');
  assert.ok(approachAt >= 0 && arriveAt > approachAt);
});

test('skip ends the ride at the destination immediately', () => {
  const { state, events } = run(500, 1, true);
  assert.equal(state.phase, 'finished');
  assert.equal(state.distance, 500);
  assert.equal(state.door, 1);
  assert.ok(events.includes('complete'));
});

test('the train can reverse toward an earlier station', () => {
  const state = createRideState();
  state.distance = 80;
  state.phase = 'run';
  state.velocity = 10;
  for (let i = 0; i < 60 * 20 && state.phase === 'run'; i++) stepRide(state, 1 / 60, 25, false);
  assert.ok(state.distance <= 25.01);
  assert.notEqual(state.phase, 'run');
});
