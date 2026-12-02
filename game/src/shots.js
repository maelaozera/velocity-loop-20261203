// Screenshot staging: ?shot=start|play|battle|finish&seed=1 sets the game to a
// fixed, deterministic state so screenshots are real renders of the game code.
// Nothing here is a mock: the same cars, track and HUD draw as in live play.
import { LAPS } from './config.js';
import { pointAt } from './track.js';
import { updateProgress } from './cars.js';

function placeCarOnTrack(car, track, t, lateral, speed, lap = 1) {
  const p = pointAt(track, t);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.lap = lap;
  car.t = t;
  car.prevT = t;
  car.nextCheckpoint = 0;
  car.hintIndex = p.index;
  updateProgress(car, track, 0);
  car.nextCheckpoint = lap === 1 ? 0 : 3;
  car.lapStart = 0;
}

export function applyShot(state, name, track) {
  const cars = state.cars;
  const player = state.player;
  if (name === 'start') {
    // On the grid behind the line, countdown showing 3.
    state.phase = 'countdown';
    state.countdown = 3;
    state.countdownT = 0.9;
    state.raceTime = 0;
    cars.forEach((car, i) => {
      const slot = i === 0 ? 0 : i;
      placeCarOnTrack(car, track, 0.982 - slot * 0.014, (i % 2 === 0 ? -14 : 14), 0, 1);
      car.progress = car.t - 1;
      car.lap = 1;
      car.nextCheckpoint = 0;
    });
    state.message = '';
  } else if (name === 'play') {
    // Mid-race, lap 2, player chasing the leader through the top chicane.
    state.phase = 'running';
    state.raceTime = 74.2;
    placeCarOnTrack(player, track, 0.44, 6, 232, 2);
    player.lapStart = 41.8;
    player.bestLap = 32.4;
    player.lastLap = 33.1;
    placeCarOnTrack(cars[0], track, 0.472, -8, 246, 2);
    placeCarOnTrack(cars[1], track, 0.438, -14, 228, 2);
    placeCarOnTrack(cars[2], track, 0.401, 10, 221, 2);
    cars.forEach((c) => { c.nextCheckpoint = 3; });
    state.message = '';
  } else if (name === 'battle') {
    // Side by side down the start/finish straight, lap 2.
    state.phase = 'running';
    state.raceTime = 58.6;
    placeCarOnTrack(player, track, 0.235, 10, 218, 2);
    player.lapStart = 26.1;
    player.bestLap = 31.9;
    placeCarOnTrack(cars[0], track, 0.238, -10, 220, 2);
    placeCarOnTrack(cars[1], track, 0.21, 8, 205, 2);
    placeCarOnTrack(cars[2], track, 0.19, -6, 198, 2);
    cars.forEach((c) => { c.nextCheckpoint = 3; });
    state.message = '';
  } else if (name === 'finish') {
    // Player has just taken the chequered flag in 1st.
    state.phase = 'finished';
    state.raceTime = 98.42;
    placeCarOnTrack(player, track, 0.004, 4, 96, LAPS);
    player.finished = true;
    player.finishTime = 98.42;
    player.bestLap = 31.87;
    player.lastLap = 32.05;
    placeCarOnTrack(cars[0], track, 0.988, -10, 60, LAPS);
    placeCarOnTrack(cars[1], track, 0.972, 12, 55, LAPS);
    placeCarOnTrack(cars[2], track, 0.955, -8, 50, LAPS);
    state.message = '';
  } else {
    return false;
  }
  state.frozen = true;
  state.shotName = name;
  return true;
}
