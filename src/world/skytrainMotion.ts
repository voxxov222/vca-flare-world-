export const RIDE = {
  maxSpeed: 16,
  accel: 5.5,
  brake: 8.5,
  doorSeconds: 1.05,
  boardHoldSeconds: 0.75,
  dwellSeconds: 3.2,
} as const;

export type RidePhase = 'board-open' | 'board-hold' | 'depart' | 'run' | 'open' | 'hold' | 'finished';
export type RideEvent = 'approach' | 'arrive' | 'doors-open' | 'doors-close' | 'complete';

export interface RideState {
  distance: number;
  velocity: number;
  phase: RidePhase;
  door: number;
  dwell: number;
  approachSent: boolean;
  arriveSent: boolean;
  doorsOpenSent: boolean;
  doorsCloseSent: boolean;
}

export function createRideState(): RideState {
  return {
    distance: 0,
    velocity: 0,
    phase: 'finished',
    door: 0,
    dwell: 0,
    approachSent: false,
    arriveSent: false,
    doorsOpenSent: false,
    doorsCloseSent: false,
  };
}

export function beginTrip(state: RideState): void {
  state.velocity = 0;
  state.dwell = 0;
  state.phase = 'board-open';
  state.approachSent = false;
  state.arriveSent = false;
  state.doorsOpenSent = false;
  state.doorsCloseSent = false;
}

export function rideStatus(state: RideState): string {
  switch (state.phase) {
    case 'board-open':
      return 'Doors opening';
    case 'board-hold':
      return 'Doors open';
    case 'depart':
      return 'Doors closing';
    case 'run':
      return state.approachSent ? 'Arriving' : 'In transit';
    case 'open':
      return 'Doors opening';
    case 'hold':
      return 'Doors open';
    case 'finished':
      return 'Arrived';
    default: {
      const neverPhase: never = state.phase;
      return neverPhase;
    }
  }
}

function moveDoor(state: RideState, dt: number, target: number): void {
  const step = dt / RIDE.doorSeconds;
  if (state.door < target) state.door = Math.min(target, state.door + step);
  else state.door = Math.max(target, state.door - step);
}

/** One-dimensional ride along a precomputed spline length, in metres and seconds. */
export function stepRide(state: RideState, dt: number, goal: number, skip: boolean): RideEvent[] {
  const events: RideEvent[] = [];
  const step = Math.min(Math.max(dt, 0), 0.05);
  if (skip) {
    if (state.phase === 'finished' && Math.abs(state.distance - goal) < 0.01) return events;
    state.distance = goal;
    state.velocity = 0;
    state.door = 1;
    state.phase = 'finished';
    if (!state.arriveSent) {
      state.arriveSent = true;
      events.push('arrive');
    }
    if (!state.doorsOpenSent) {
      state.doorsOpenSent = true;
      events.push('doors-open');
    }
    events.push('complete');
    return events;
  }
  if (state.phase === 'finished') return events;

  if (state.phase === 'board-open' || state.phase === 'open') {
    state.velocity = 0;
    if (state.phase === 'open') state.distance = goal;
    moveDoor(state, step, 1);
    if (state.door >= 1) {
      state.door = 1;
      state.dwell = 0;
      state.phase = state.phase === 'board-open' ? 'board-hold' : 'hold';
      if (!state.doorsOpenSent) {
        state.doorsOpenSent = true;
        events.push('doors-open');
      }
    }
    return events;
  }

  if (state.phase === 'board-hold' || state.phase === 'hold') {
    state.velocity = 0;
    state.dwell += step;
    const limit = state.phase === 'board-hold' ? RIDE.boardHoldSeconds : RIDE.dwellSeconds;
    if (state.dwell >= limit) {
      state.dwell = 0;
      if (state.phase === 'board-hold') {
        state.phase = 'depart';
        state.doorsCloseSent = false;
      } else {
        state.phase = 'finished';
        events.push('complete');
      }
    }
    return events;
  }

  if (state.phase === 'depart') {
    state.velocity = 0;
    moveDoor(state, step, 0);
    if (state.door <= 0) {
      state.door = 0;
      state.phase = 'run';
      state.doorsOpenSent = false;
      if (!state.doorsCloseSent) {
        state.doorsCloseSent = true;
        events.push('doors-close');
      }
    }
    return events;
  }

  if (state.phase !== 'run') {
    const neverPhase: never = state.phase;
    throw new Error('Unhandled ride phase ' + String(neverPhase));
  }

  const remaining = goal - state.distance;
  const dir = Math.sign(remaining) || 1;
  const absRemaining = Math.abs(remaining);
  const stopDist = (state.velocity * state.velocity) / (2 * RIDE.brake);
  const braking = absRemaining <= stopDist + 0.55;
  if (!state.approachSent && absRemaining < Math.max(22, stopDist + 16)) {
    state.approachSent = true;
    events.push('approach');
  }
  const target = braking ? 0 : RIDE.maxSpeed;
  if (state.velocity < target) state.velocity = Math.min(target, state.velocity + RIDE.accel * step);
  else state.velocity = Math.max(target, state.velocity - RIDE.brake * step);
  const advance = Math.min(absRemaining, state.velocity * step);
  state.distance += dir * advance;
  const left = Math.abs(goal - state.distance);
  if (state.velocity < 0.45 && left < 1.25) {
    state.distance = goal;
    state.velocity = 0;
    state.phase = 'open';
    state.doorsOpenSent = false;
    if (!state.approachSent) {
      state.approachSent = true;
      events.push('approach');
    }
    if (!state.arriveSent) {
      state.arriveSent = true;
      events.push('arrive');
    }
  }
  return events;
}
