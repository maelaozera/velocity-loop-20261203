// Track geometry: a closed Catmull-Rom spline through TRACK_POINTS, sampled into
// evenly spaced points with cumulative lengths, plus a nearest-point lookup used
// for lap/checkpoint logic, off-track detection and the AI racing line.
import { TRACK_POINTS, TRACK_HALF } from './config.js';

const SAMPLES_PER_SEGMENT = 26;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Resample to near-even spacing so parameter t maps to distance.
  const cum = [0];
  for (let i = 1; i < raw.length; i++) {
    const dx = raw[i][0] - raw[i - 1][0];
    const dy = raw[i][1] - raw[i - 1][1];
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }
  const dx0 = raw[0][0] - raw[raw.length - 1][0];
  const dy0 = raw[0][1] - raw[raw.length - 1][1];
  const total = cum[cum.length - 1] + Math.hypot(dx0, dy0);
  const count = raw.length;
  const step = total / count;
  const samples = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const target = k * step;
    while (j < cum.length - 1 && cum[j + 1] < target) j++;
    const a = raw[j];
    const b = raw[(j + 1) % count];
    const segLen = (cum[(j + 1) % count] ?? total) - cum[j];
    const f = segLen > 0 ? (target - cum[j]) / segLen : 0;
    samples.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  // Heading (radians) and curvature at each sample.
  const heading = samples.map((_, i) => {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  const curve = samples.map((_, i) => {
    let d = heading[(i + 1) % count] - heading[(i - 1 + count) % count];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  });
  return { samples, heading, curve, total, count, step };
}

// Point on the centreline at parameter t in [0, 1).
export function pointAt(track, t) {
  const tt = ((t % 1) + 1) % 1;
  const idx = tt * track.count;
  const i0 = Math.floor(idx) % track.count;
  const i1 = (i0 + 1) % track.count;
  const f = idx - Math.floor(idx);
  const a = track.samples[i0];
  const b = track.samples[i1];
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: track.heading[i0],
    index: i0,
  };
}

// Nearest centreline sample to (x, y): parameter t, lateral offset (signed,
// positive to the left of travel) and distance to the centreline.
export function nearestOnTrack(track, x, y, hintIndex = 0) {
  // Coarse search from the hint, then refine around the best sample.
  let best = -1;
  let bestD = Infinity;
  const count = track.count;
  for (let k = 0; k < count; k += 4) {
    const i = (hintIndex + k) % count;
    const p = track.samples[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -4; k <= 4; k++) {
    const i = (best + k + count) % count;
    const p = track.samples[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = track.samples[best];
  const h = track.heading[best];
  const dx = x - p[0];
  const dy = y - p[1];
  // Left normal of heading (-sin, cos) gives the signed lateral offset.
  const lateral = dx * -Math.sin(h) + dy * Math.cos(h);
  return {
    t: best / count,
    index: best,
    dist: Math.sqrt(bestD),
    lateral,
    angle: h,
  };
}

export function isOffTrack(track, x, y, hintIndex = 0) {
  const near = nearestOnTrack(track, x, y, hintIndex);
  return { off: Math.abs(near.lateral) > TRACK_HALF, near };
}
