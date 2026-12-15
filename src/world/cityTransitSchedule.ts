import type { TransitLine } from './cityTransitNetwork';
import { beginTrip, createRideState, rideStatus, stepRide, type RideEvent, type RideState } from './skytrainMotion';

export interface ServiceState extends RideState {
  stopIndex: number;
  goal: number;
}

const LAYOVER = 2.15;

/** Distance ahead of `distance` where the train meets `stationArc`, wrapping the loop forward. */
export function forwardGoal(distance: number, stationArc: number, length: number) {
  const span = Math.max(length, 0.001);
  const here = ((distance % span) + span) % span;
  let delta = stationArc - here;
  if (delta <= 0.45) delta += span;
  return distance + delta;
}

export function createService(line: TransitLine, stopIndex: number, dwellSeed = 0): ServiceState {
  const count = line.stations.length;
  const index = ((stopIndex % count) + count) % count;
  const base = createRideState();
  const arc = line.stations[index]?.arc ?? 0;
  base.distance = arc;
  base.phase = 'finished';
  base.door = 1;
  base.dwell = dwellSeed;
  base.velocity = 0;
  return { ...base, stopIndex: index, goal: arc };
}

function departToward(state: ServiceState, line: TransitLine, stopIndex: number) {
  const count = line.stations.length;
  const index = ((stopIndex % count) + count) % count;
  state.stopIndex = index;
  state.goal = forwardGoal(state.distance, line.stations[index].arc, line.length);
  state.dwell = 0;
  beginTrip(state);
}

/** Run one in-service train around its loop. Doors stay open during the layover, then the train leaves for the next station. */
export function stepService(state: ServiceState, line: TransitLine, dt: number): RideEvent[] {
  const step = Math.min(Math.max(dt, 0), 0.05);
  if (state.phase === 'finished') {
    state.velocity = 0;
    state.door = 1;
    state.dwell += step;
    if (state.dwell < LAYOVER) return [];
    departToward(state, line, state.stopIndex + 1);
    return [];
  }
  const events = stepRide(state, step, state.goal, false);
  if (events.includes('complete')) {
    state.phase = 'finished';
    state.door = 1;
    state.velocity = 0;
    state.dwell = 0;
  }
  return events;
}

/** Jump the train to a station and open the doors. Used by Skip journey. */
export function skipService(state: ServiceState, line: TransitLine, stopIndex: number): RideEvent[] {
  const count = Math.max(1, line.stations.length);
  const index = ((stopIndex % count) + count) % count;
  state.goal = forwardGoal(state.distance, line.stations[index].arc, line.length);
  state.stopIndex = index;
  const events = stepRide(state, 0.016, state.goal, true);
  state.phase = 'finished';
  state.door = 1;
  state.velocity = 0;
  state.dwell = 0;
  return events;
}

export function serviceStatus(state: ServiceState) {
  if (state.phase === 'finished') return state.dwell < 0.4 ? 'Arrived' : 'Boarding';
  return rideStatus(state);
}
