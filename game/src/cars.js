// Cars: arcade physics for the player and racing-line AI for the rivals.
// Progress is measured along the track centreline: lap counting, checkpoints
// and race position all derive from it, so cutting a corner cannot skip a lap.
import {
  AI_TOP_SPEED, CAR_H, CAR_W, LAPS, PLAYER_ACCEL, PLAYER_BRAKE,
  PLAYER_TOP_SPEED, REVERSE_MAX, TRACK_HALF,
} from './config.js';
import { nearestOnTrack, pointAt } from './track.js';

export const CHECKPOINTS = [0.25, 0.5, 0.75];

export function makeCar(opts) {
  return {
    name: opts.name,
    color: opts.color,
    isPlayer: !!opts.isPlayer,
    x: opts.x, y: opts.y, angle: opts.angle,
    speed: 0,
    lap: 1,
    progress: 0,          // lap-1 + t, the race-ordering value
    t: 0,
    prevT: 0,
    nextCheckpoint: 0,    // index into CHECKPOINTS
    finished: false,
    finishTime: null,
    lapStart: 0,
    bestLap: null,
    lastLap: null,
    wrongWay: false,
    offTrack: false,
    skidding: false,
    hintIndex: 0,
    aiOffset: opts.aiOffset ?? 0,
    aiTarget: opts.aiTarget ?? AI_TOP_SPEED,
    wobble: opts.wobble ?? 0,
    gridSlot: opts.gridSlot ?? 0,
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Advance lap/checkpoint bookkeeping from the car's centreline parameter.
export function updateProgress(car, track, raceTime) {
  const near = nearestOnTrack(track, car.x, car.y, car.hintIndex);
  car.hintIndex = near.index;
  car.t = near.t;
  car.offTrack = Math.abs(near.lateral) > TRACK_HALF;
  // Wrong-way: t moving backwards by a clear margin.
  let dt = car.t - car.prevT;
  if (dt > 0.5) dt -= 1;
  if (dt < -0.5) dt += 1;
  car.wrongWay = dt < -0.004 && car.speed > 40;
  if (car.prevT > 0.85 && car.t < 0.15 && !car.finished) {
    // Crossed the start/finish line forwards.
    if (car.nextCheckpoint >= CHECKPOINTS.length) {
      const lapTime = raceTime - car.lapStart;
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap += 1;
      car.lapStart = raceTime;
      car.nextCheckpoint = 0;
      if (car.lap > LAPS) {
        car.finished = true;
        car.finishTime = raceTime;
        car.lap = LAPS;
      }
    }
  } else if (car.prevT < 0.15 && car.t > 0.85) {
    // Crossed the line backwards: undo a lap if one was just counted.
    if (car.lap > 1) { car.lap -= 1; car.nextCheckpoint = CHECKPOINTS.length; }
  }
  // Checkpoints must be passed in order before a lap counts.
  if (car.nextCheckpoint < CHECKPOINTS.length && car.t >= CHECKPOINTS[car.nextCheckpoint] && car.prevT < CHECKPOINTS[car.nextCheckpoint]) {
    car.nextCheckpoint += 1;
  }
  car.prevT = car.t;
  car.progress = (car.finished ? LAPS : car.lap - 1) + car.t;
}

export function updatePlayer(car, input, track, dt) {
  const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0) + input.mouseSteer;
  const throttle = input.up || input.mouseThrottle ? 1 : 0;
  const braking = input.down ? 1 : 0;
  const speedAbs = Math.abs(car.speed);
  const grip = car.offTrack ? 0.45 : 1;
  if (throttle) {
    car.speed += PLAYER_ACCEL * grip * dt;
    if (car.offTrack && car.speed > 150) car.speed = 150;
  } else if (braking) {
    if (car.speed > 5) car.speed -= PLAYER_BRAKE * dt;
    else car.speed -= PLAYER_ACCEL * 0.45 * dt;
  } else {
    car.speed -= car.speed * 0.35 * dt; // coast drag
  }
  if (car.offTrack) car.speed -= car.speed * 0.9 * dt; // grass drag
  car.speed -= car.speed * 0.06 * dt; // rolling drag
  const top = car.offTrack ? 150 : PLAYER_TOP_SPEED;
  if (car.speed > top) car.speed = top;
  if (car.speed < -REVERSE_MAX) car.speed = -REVERSE_MAX;
  if (Math.abs(car.speed) < 2 && !throttle && !braking) car.speed = 0;
  // Steering authority grows with speed, fades at a standstill; reverse flips it.
  const steerAuthority = Math.min(1, speedAbs / 130);
  const turnRate = 2.9 * steerAuthority * (car.speed >= 0 ? 1 : -1);
  car.angle += steerInput * turnRate * dt;
  car.skidding = Math.abs(steerInput) > 0.7 && speedAbs > 210 && grip === 1;
  if (car.skidding) car.speed -= car.speed * 0.12 * dt;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  keepOnTrack(car, track);
}

export function updateAI(car, track, dt, playerProgress) {
  // Rubber-band: a rival far behind gets a little faster, one far ahead slower.
  const gap = playerProgress - car.progress;
  let target = car.aiTarget + car.wobble;
  if (gap > 0.06) target *= 1.07;
  if (gap < -0.06) target *= 0.95;
  if (car.offTrack) target = Math.min(target, 140);
  const look = pointAt(track, car.t + 0.018);
  const tx = look.x + -Math.sin(look.angle) * car.aiOffset;
  const ty = look.y + Math.cos(look.angle) * car.aiOffset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  const speedAbs = Math.abs(car.speed);
  const turnRate = 2.7 * Math.min(1, speedAbs / 120);
  car.angle += steer * turnRate * dt;
  if (car.speed < target) car.speed += 380 * dt;
  else car.speed -= 300 * dt;
  if (car.speed > target) car.speed = target;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  keepOnTrack(car, track);
}

// Soft wall: beyond the verge the car is pushed back and scrubbed of speed.
function keepOnTrack(car, track) {
  const near = nearestOnTrack(track, car.x, car.y, car.hintIndex);
  car.hintIndex = near.index;
  const limit = TRACK_HALF + 26;
  if (Math.abs(near.lateral) > limit) {
    const excess = Math.abs(near.lateral) - limit;
    const sign = Math.sign(near.lateral);
    const nx = -Math.sin(near.angle);
    const ny = Math.cos(near.angle);
    car.x -= nx * sign * excess;
    car.y -= ny * sign * excess;
    car.speed *= 0.55;
  }
}

export function carCorners(car) {
  const c = Math.cos(car.angle);
  const s = Math.sin(car.angle);
  const hw = CAR_W / 2;
  const hh = CAR_H / 2;
  return [
    [car.x + c * hw - s * hh, car.y + s * hw + c * hh],
    [car.x + c * hw + s * hh, car.y + s * hw - c * hh],
    [car.x - c * hw + s * hh, car.y - s * hw - c * hh],
    [car.x - c * hw - s * hh, car.y - s * hw + c * hh],
  ];
}

// Race order: finished cars by finish time, then by progress.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
