// Velocity Loop — shared constants for the racing game.
// A top-down circuit racer: 3 laps around a closed loop, 4 cars, keyboard + mouse.
export const VIEW_W = 1280;
export const VIEW_H = 480;
export const LAPS = 5;
export const TRACK_HALF = 34;
export const PLAYER_TOP_SPEED = 330;
export const PLAYER_ACCEL = 470;
export const PLAYER_BRAKE = 640;
export const REVERSE_MAX = 90;
export const AI_TOP_SPEED = 318;
export const CAR_W = 30;
export const CAR_H = 16;

// Track centreline control points (closed Catmull-Rom loop) in canvas pixels.
// The start/finish straight runs along the bottom, with a chicane at the top.
export const TRACK_POINTS = [
  [210, 392], [470, 404], [760, 398], [1010, 388],
  [1150, 330], [1185, 235], [1120, 140], [985, 92],
  [820, 72], [700, 96], [610, 128], [500, 88],
  [330, 76], [190, 100], [105, 175], [95, 280],
  [130, 360],
];

export const COLORS = {
  grass: '#3f9e4d',
  grassDark: '#378a44',
  asphalt: '#3c3f45',
  asphaltEdge: '#f2f2f2',
  kerbRed: '#d9392b',
  kerbWhite: '#f5f5f5',
  line: '#e8e8e8',
  player: '#ff7a1a',
  rivals: ['#2f7fe0', '#22b573', '#9b59d0'],
  shadow: 'rgba(0,0,0,0.30)',
};

// Deterministic PRNG (mulberry32) so renders are stable between runs.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Speed in px/s shown as km/h on the HUD.
export function toKmh(speed) {
  return Math.round(Math.abs(speed) * 0.92);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
