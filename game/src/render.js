// Rendering: everything is drawn on one canvas — grass, asphalt, kerbs, the
// checkered start line, skid marks and the cars. The whole circuit is visible
// at once, so the track reads from a single screenshot.
import { CAR_H, CAR_W, COLORS, TRACK_HALF, VIEW_H, VIEW_W, rng } from './config.js';

let grassLayer = null;

function buildGrass() {
  const off = document.createElement('canvas');
  off.width = VIEW_W;
  off.height = VIEW_H;
  const g = off.getContext('2d');
  g.fillStyle = COLORS.grass;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const r = rng(20261203);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = r() < 0.5 ? COLORS.grassDark : 'rgba(255,255,255,0.05)';
    const w = 14 + r() * 42;
    const h = 8 + r() * 22;
    g.beginPath();
    g.ellipse(r() * VIEW_W, r() * VIEW_H, w, h, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // A few trees outside the circuit for depth.
  for (let i = 0; i < 14; i++) {
    const x = 24 + r() * (VIEW_W - 48);
    const y = 18 + r() * (VIEW_H - 36);
    g.fillStyle = '#2c7a38';
    g.beginPath();
    g.arc(x, y, 9 + r() * 5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3aa84c';
    g.beginPath();
    g.arc(x - 3, y - 3, 6 + r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return off;
}

function trackPath(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.samples[0][0], track.samples[0][1]);
  for (let i = 1; i < track.samples.length; i++) {
    ctx.lineTo(track.samples[i][0], track.samples[i][1]);
  }
  ctx.closePath();
}

function drawStartLine(ctx, track) {
  const p = track.samples[0];
  const h = track.heading[0];
  const cols = 8;
  const rows = 2;
  const cellW = (TRACK_HALF * 2) / cols;
  const cellH = 7;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(h);
  for (let rI = 0; rI < rows; rI++) {
    for (let cI = 0; cI < cols; cI++) {
      ctx.fillStyle = (rI + cI) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-TRACK_HALF + cI * cellW, -cellH + rI * cellH, cellW, cellH);
    }
  }
  ctx.restore();
}

function drawKerbs(ctx, track) {
  // Red/white blocks on the outside of the sharpest corners.
  for (let i = 0; i < track.count; i += 2) {
    if (track.curve[i] < 0.012) continue;
    const p = track.samples[i];
    const h = track.heading[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    // Signed heading change across the corner: in canvas coords a positive
    // delta is a right turn, whose outside is the left of travel.
    let d = track.heading[(i + 6) % track.count] - track.heading[(i - 6 + track.count) % track.count];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const side = d >= 0 ? 1 : -1;
    const ox = nx * side * (TRACK_HALF + 5);
    const oy = ny * side * (TRACK_HALF + 5);
    ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? COLORS.kerbRed : COLORS.kerbWhite;
    ctx.save();
    ctx.translate(p[0] + ox, p[1] + oy);
    ctx.rotate(h);
    ctx.fillRect(-4, -6, 8, 12);
    ctx.restore();
  }
}

function drawCar(ctx, car) {
  // Shadow.
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(car.x + 3, car.y + 4, CAR_W / 2 + 1, CAR_H / 2 + 2, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 5);
  ctx.fill();
  // Nose stripe and cockpit.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(CAR_W / 2 - 9, -CAR_H / 2 + 2, 6, CAR_H - 4);
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.roundRect(-4, -CAR_H / 2 + 3, 11, CAR_H - 6, 3);
  ctx.fill();
  // Rear wing and headlights.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-CAR_W / 2, -CAR_H / 2, 3, CAR_H);
  ctx.fillStyle = '#fff6b0';
  ctx.fillRect(CAR_W / 2 - 1, -CAR_H / 2 + 2, 2, 3);
  ctx.fillRect(CAR_W / 2 - 1, CAR_H / 2 - 5, 2, 3);
  ctx.restore();
  // Name tag above the car.
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(car.name, car.x + 1, car.y - CAR_H / 2 - 6 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(car.name, car.x, car.y - CAR_H / 2 - 6);
}

export function render(ctx, track, state) {
  if (!grassLayer) grassLayer = buildGrass();
  ctx.drawImage(grassLayer, 0, 0);
  // Asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke();
  // Edge lines.
  trackPath(ctx, track);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK_HALF * 2 + 4;
  ctx.globalCompositeOperation = 'destination-over';
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  trackPath(ctx, track);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([16, 18]);
  trackPath(ctx, track);
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  drawKerbs(ctx, track);
  drawStartLine(ctx, track);
  // Skid marks.
  for (const mark of state.skids) {
    ctx.strokeStyle = `rgba(20,20,20,${mark.alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
  // Cars: rivals first, player last so it stays on top.
  for (const car of state.cars) if (!car.isPlayer) drawCar(ctx, car);
  drawCar(ctx, state.player);
  // Wrong-way / off-track hint arrow over the player.
  if (state.player.wrongWay && state.phase === 'running') {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('WRONG WAY — TURN AROUND', state.player.x, state.player.y - 34);
  }
}
