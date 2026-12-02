// Velocity Loop — main loop, race state machine and HUD.
// Phases: title -> countdown -> running -> finished, with pause on top.
// The whole circuit is on screen at once; the HUD is DOM so it stays crisp.
import {
  AI_TOP_SPEED, CAR_W, COLORS, LAPS, PLAYER_TOP_SPEED, TRACK_HALF, VIEW_H, VIEW_W,
  formatTime, toKmh,
} from './config.js';
import { buildTrack, pointAt } from './track.js';
import { makeCar, raceOrder, updateAI, updatePlayer, updateProgress } from './cars.js';
import { render } from './render.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const track = buildTrack();
const audio = makeAudio();
const input = makeInput(canvas, handleAction);
input.audioResume = () => audio.resume();

const el = (id) => document.getElementById(id);
const hud = {
  lap: el('hud-lap'), pos: el('hud-pos'), speed: el('hud-speed'),
  speedBar: el('speed-bar'), time: el('hud-time'), best: el('hud-best'),
  msg: el('hud-msg'), sub: el('hud-sub'),
  title: el('overlay-title'), results: el('overlay-results'), pause: el('overlay-pause'),
  resPos: el('res-pos'), resTime: el('res-time'), resBest: el('res-best'),
  resRows: el('res-rows'), hint: el('hud-hint'),
};

const state = {
  phase: 'title', // title | countdown | running | paused | finished
  prevPhase: 'title',
  raceTime: 0,
  countdown: 3,
  countdownT: 0,
  message: '',
  messageT: 0,
  skids: [],
  cars: [],
  player: null,
  frozen: false,
  shotName: null,
  prevLap: 1,
};

function gridSpot(slot) {
  // Two-by-two grid just behind the start line.
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const t = 0.982 - row * 0.014;
  const p = pointAt(track, t);
  const lateral = col === 0 ? -14 : 14;
  return {
    x: p.x + -Math.sin(p.angle) * lateral,
    y: p.y + Math.cos(p.angle) * lateral,
    angle: p.angle, t,
  };
}

function setupRace() {
  const defs = [
    { name: 'YOU', color: COLORS.player, isPlayer: true, aiOffset: 0 },
    { name: 'NOVA', color: COLORS.rivals[0], aiOffset: -11, aiTarget: AI_TOP_SPEED + 6, wobble: 4 },
    { name: 'FERN', color: COLORS.rivals[1], aiOffset: 11, aiTarget: AI_TOP_SPEED - 2, wobble: -3 },
    { name: 'ORBIT', color: COLORS.rivals[2], aiOffset: -4, aiTarget: AI_TOP_SPEED - 10, wobble: 5 },
  ];
  // Player starts at the back of the grid: overtaking is the game.
  const order = [defs[1], defs[3], defs[2], defs[0]];
  state.cars = order.map((d, slot) => {
    const spot = gridSpot(slot);
    const car = makeCar({
      name: d.name, color: d.color, isPlayer: d.isPlayer,
      x: spot.x, y: spot.y, angle: spot.angle,
      aiOffset: d.aiOffset, aiTarget: d.aiTarget, wobble: d.wobble,
      gridSlot: slot,
    });
    car.t = spot.t;
    car.prevT = spot.t;
    car.progress = spot.t - 1;
    return car;
  });
  state.player = state.cars.find((c) => c.isPlayer);
  state.skids = [];
  state.raceTime = 0;
  state.prevLap = 1;
  state.message = '';
  for (const car of state.cars) {
    car.lap = 1;
    car.lapStart = 0;
    car.nextCheckpoint = 0;
    car.finished = false;
    car.finishTime = null;
    car.bestLap = null;
    car.lastLap = null;
  }
}

function startCountdown() {
  setupRace();
  state.phase = 'countdown';
  state.countdown = 3;
  state.countdownT = 0;
  audio.resume();
  showOnly(null);
}

function startRace() {
  state.phase = 'running';
  state.raceTime = 0;
  for (const car of state.cars) car.lapStart = 0;
  audio.countdown(true);
  flash('GO!', '');
}

function finishRace() {
  state.phase = 'finished';
  audio.finish();
  audio.setEngine(0, false);
  const order = raceOrder(state.cars);
  const pos = order.indexOf(state.player) + 1;
  hud.resPos.textContent = pos === 1 ? '1st — YOU WIN!' : `${pos}${['th', 'st', 'nd', 'rd'][pos] || 'th'} place`;
  hud.resTime.textContent = formatTime(state.player.finishTime ?? state.raceTime);
  hud.resBest.textContent = formatTime(state.player.bestLap);
  hud.resRows.innerHTML = order.map((c, i) => {
    const t = c.finished ? formatTime(c.finishTime) : `Lap ${c.lap}/${LAPS}`;
    return `<div class="res-row${c.isPlayer ? ' me' : ''}"><span>${i + 1}. ${c.name}</span><span>${t}</span></div>`;
  }).join('');
  showOnly(hud.results);
}

function showOnly(overlay) {
  for (const o of [hud.title, hud.results, hud.pause]) o.classList.toggle('hidden', o !== overlay);
  hud.hint.classList.toggle('hidden', state.phase !== 'running' && state.phase !== 'countdown');
}

function flash(text, sub) {
  state.message = text;
  hud.sub.textContent = sub;
  state.messageT = 1.4;
}

function handleAction(action) {
  audio.resume();
  if (action === 'confirm') {
    if (state.phase === 'title' || state.phase === 'finished') startCountdown();
    return;
  }
  if (action === 'restart') {
    startCountdown();
    return;
  }
  if (action === 'pause') {
    if (state.phase === 'running' || state.phase === 'countdown') {
      state.prevPhase = state.phase;
      state.phase = 'paused';
      audio.setEngine(0, false);
      showOnly(hud.pause);
    } else if (state.phase === 'paused') {
      state.phase = state.prevPhase;
      showOnly(null);
    }
    return;
  }
  if (action === 'mute') {
    const muted = audio.toggleMute();
    flash(muted ? 'SOUND OFF' : 'SOUND ON', '');
  }
}

function update(dt) {
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const step = Math.floor(state.countdownT);
    const shown = 3 - step;
    if (shown !== state.countdown && shown > 0) {
      state.countdown = shown;
      audio.countdown(false);
    }
    if (state.countdownT >= 3) startRace();
    return;
  }
  if (state.phase !== 'running') return;
  state.raceTime += dt;
  const p = state.player;
  const prevX = p.x;
  const prevY = p.y;
  updatePlayer(p, input, track, dt);
  if (p.skidding) {
    state.skids.push({ x1: prevX, y1: prevY, x2: p.x, y2: p.y, alpha: 0.5 });
    if (state.skids.length > 220) state.skids.splice(0, state.skids.length - 220);
  }
  for (const mark of state.skids) mark.alpha *= (1 - dt * 0.12);
  for (const car of state.cars) {
    if (!car.isPlayer) updateAI(car, track, dt, p.progress);
    updateProgress(car, track, state.raceTime);
  }
  if (p.lap !== state.prevLap && p.lap <= LAPS) {
    state.prevLap = p.lap;
    audio.lap();
    flash(`LAP ${p.lap}/${LAPS}`, p.lastLap !== null ? `Last lap ${formatTime(p.lastLap)}` : '');
  }
  if (p.finished && state.phase === 'running') finishRace();
  audio.setEngine(p.speed, true);
}

function drawHud() {
  const p = state.player;
  const order = raceOrder(state.cars);
  const pos = order.indexOf(p) + 1;
  hud.lap.textContent = `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`;
  hud.pos.textContent = `${pos}${['th', 'st', 'nd', 'rd'][pos] || 'th'} / 4`;
  hud.pos.style.color = pos === 1 ? '#ffd23e' : '#ffffff';
  hud.speed.textContent = toKmh(p.speed);
  hud.speedBar.style.width = `${Math.min(100, (Math.abs(p.speed) / PLAYER_TOP_SPEED) * 100)}%`;
  hud.time.textContent = formatTime(state.raceTime);
  hud.best.textContent = formatTime(p.bestLap);
  if (state.phase === 'countdown') {
    hud.msg.textContent = state.countdown;
    hud.msg.style.color = '#ffd23e';
    hud.sub.textContent = 'Get ready…';
  } else if (state.messageT > 0) {
    hud.msg.textContent = state.message;
    hud.msg.style.color = '#ffffff';
  } else if (p.wrongWay && state.phase === 'running') {
    hud.msg.textContent = 'WRONG WAY';
    hud.msg.style.color = '#ff5a4e';
    hud.sub.textContent = 'Turn around!';
  } else {
    hud.msg.textContent = '';
    if (state.phase === 'running') hud.sub.textContent = '';
  }
  hud.msg.style.opacity = hud.msg.textContent ? '1' : '0';
  input.carX = p.x;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    update(dt);
    if (state.messageT > 0) state.messageT -= dt;
  }
  render(ctx, track, state);
  drawHud();
  requestAnimationFrame(frame);
}

// Buttons (mouse play).
el('btn-start').addEventListener('click', () => { audio.resume(); startCountdown(); });
el('btn-again').addEventListener('click', () => { audio.resume(); startCountdown(); });
el('btn-resume').addEventListener('click', () => handleAction('pause'));
el('btn-restart').addEventListener('click', () => { audio.resume(); startCountdown(); });
el('btn-mute').addEventListener('click', () => handleAction('mute'));

// Boot.
setupRace();
showOnly(hud.title);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && applyShot(state, shot, track)) {
  showOnly(state.phase === 'finished' ? hud.results : null);
  if (state.phase === 'finished') finishRace();
  document.title = `Velocity Loop — ${shot}`;
} else {
  state.phase = 'title';
}
// Debug handle for automated play-testing (read-only state inspection).
window.__velocityLoop = { state, track };
requestAnimationFrame(frame);
