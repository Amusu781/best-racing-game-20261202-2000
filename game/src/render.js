// render.js — everything the player sees: the track, the cars, the HUD and the
// menus, all drawn on one canvas so every screenshot is the game itself.
import { TRACK_WIDTH, CUPS } from './tracks.js';

const W = 1280, H = 800;

export function drawCar(ctx, x, y, angle, colour, isPlayer, boostOn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (boostOn) {
    ctx.fillStyle = 'rgba(255,176,46,0.85)';
    ctx.beginPath();
    ctx.moveTo(-20, -7); ctx.lineTo(-34 - Math.random() * 10, 0); ctx.lineTo(-20, 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-19, -11, 38, 24);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(-18, -11, 36, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  ctx.roundRect(-4, -9, 12, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(10, -8, 4, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(14, -7, 2, 5); ctx.fillRect(14, 2, 2, 5);
  if (isPlayer) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, 6.283); ctx.stroke();
  }
  ctx.restore();
}

export function drawTrack(ctx, track, decorations, coinsTaken, t) {
  const pts = track.pts;
  // Ground
  ctx.fillStyle = track.ground;
  ctx.fillRect(track.minX - 200, track.minY - 200, track.maxX - track.minX + 400, track.maxY - track.minY + 400);
  // Grass texture: soft patches
  ctx.fillStyle = track.grass;
  for (let i = 0; i < 40; i++) {
    const a = (i * 137.5) % 6.28, r = 200 + (i * 97) % 500;
    ctx.beginPath();
    ctx.ellipse(track.minX + 700 + Math.cos(a) * r, track.minY + 400 + Math.sin(a) * r * 0.6, 90 + (i % 5) * 22, 55 + (i % 3) * 18, a, 0, 6.283);
    ctx.fill();
  }
  // Decorations
  for (const d of decorations) {
    if (d.kind === 'tree') {
      ctx.fillStyle = '#1e5c26';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#2f7d33';
      ctx.beginPath(); ctx.arc(d.x - 3, d.y - 3, d.r * 0.62, 0, 6.283); ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = '#8d97a3';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.7, 0, 6.283); ctx.fill();
    } else {
      ctx.fillStyle = '#e8e2d2';
      ctx.fillRect(d.x - d.r, d.y - d.r * 0.5, d.r * 2, d.r);
      ctx.fillStyle = '#c94f38';
      ctx.fillRect(d.x - d.r, d.y - d.r * 0.5, d.r * 2, 4);
    }
  }
  // Asphalt: wide dark stroke, then inner stroke, then edge lines.
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  path(); ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = TRACK_WIDTH + 16; ctx.stroke();
  path(); ctx.strokeStyle = '#565d68'; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
  path(); ctx.strokeStyle = '#2c313a'; ctx.lineWidth = TRACK_WIDTH - 14; ctx.stroke();
  // Centre dashes
  ctx.setLineDash([26, 30]);
  path(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs at the start/finish straight
  const s0 = pts[0], s1 = pts[1];
  const ang = Math.atan2(s1.y - s0.y, s1.x - s0.x);
  const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
  for (let i = -5; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e23b3b' : '#f5f5f5';
    ctx.fillRect(s0.x + nx * (TRACK_WIDTH / 2 + 2) - 7, s0.y + ny * (TRACK_WIDTH / 2 + 2) + i * 14 - 7, 14, 14);
    ctx.fillRect(s0.x - nx * (TRACK_WIDTH / 2 + 2) - 7, s0.y - ny * (TRACK_WIDTH / 2 + 2) + i * 14 - 7, 14, 14);
  }
  // Checkered finish line across the track
  ctx.save();
  ctx.translate(s0.x, s0.y); ctx.rotate(ang);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
    ctx.fillRect(-9 + r * 9, -46 + c * 11.5, 9, 11.5);
  }
  ctx.restore();
  // Boost pads
  for (const b of track.boosts) {
    ctx.save();
    ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath(); ctx.roundRect(-26, -30, 52, 60, 8); ctx.fill();
    ctx.fillStyle = '#7a4d00';
    ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('»»', 0, 1);
    ctx.restore();
  }
  // Coins (spin by time)
  track.coins.forEach((c, i) => {
    if (coinsTaken.has(i)) return;
    const wob = Math.abs(Math.sin(t * 3 + i));
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath(); ctx.ellipse(0, 0, 11 * (0.4 + 0.6 * wob), 11, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#a67c00'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#a67c00'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('C', 0, 1);
    ctx.restore();
  });
}

function pill(ctx, x, y, w, h, label, value, accent) {
  ctx.fillStyle = 'rgba(10,16,26,0.82)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#9fb2c8'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + 12, y + 19);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif';
  ctx.fillText(value, x + 12, y + 46);
}

export function drawHUD(ctx, race, game) {
  const car = race.car;
  const kmh = Math.round(Math.abs(car.speed) * 0.55);
  const pos = race.position;
  const posColour = pos === 1 ? '#ffd23e' : '#ffffff';
  pill(ctx, 16, 14, 150, 58, 'LAP', `${Math.min(car.lap, race.track.laps)} / ${race.track.laps}`, '#ffb02e');
  pill(ctx, 178, 14, 170, 58, 'SPEED', `${kmh} km/h`, '#37b6ff');
  pill(ctx, 360, 14, 130, 58, 'POSITION', `P${pos} / 4`, posColour);
  pill(ctx, 502, 14, 190, 58, 'TIME', fmtTime(race.time), '#ffffff');
  pill(ctx, 704, 14, 150, 58, 'COINS', `${game.coins}`, '#ffcf3d');
  pill(ctx, 866, 14, 170, 58, 'CUP POINTS', `${game.cupPoints}`, '#ff5a3c');
  // Slipstream meter
  ctx.fillStyle = 'rgba(10,16,26,0.82)';
  ctx.beginPath(); ctx.roundRect(1048, 14, 216, 58, 10); ctx.fill();
  ctx.fillStyle = '#9fb2c8'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(car.slipReady ? 'SLIPSTREAM READY — press SPACE' : 'SLIPSTREAM — draft a rival', 1060, 33);
  ctx.fillStyle = '#222f42';
  ctx.beginPath(); ctx.roundRect(1060, 42, 192, 14, 7); ctx.fill();
  ctx.fillStyle = car.slipReady ? '#ffb02e' : '#37b6ff';
  ctx.beginPath(); ctx.roundRect(1060, 42, 192 * (car.slip / 100), 14, 7); ctx.fill();
  // Track name + best lap, bottom left
  ctx.fillStyle = 'rgba(10,16,26,0.82)';
  ctx.beginPath(); ctx.roundRect(16, H - 62, 330, 48, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${race.track.name}  ·  ${CUPS[race.track.cup].name}`, 30, H - 38);
  ctx.fillStyle = '#9fb2c8'; ctx.font = '15px sans-serif';
  ctx.fillText(`Best lap ${game.bestLap[race.track.id] ? fmtTime(game.bestLap[race.track.id]) : '—'}`, 30, H - 16);
  // Minimap, bottom right
  const mw = 210, mh = 120, mx = W - mw - 16, my = H - mh - 16;
  ctx.fillStyle = 'rgba(10,16,26,0.82)';
  ctx.beginPath(); ctx.roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10); ctx.fill();
  const sx = mw / (race.track.maxX - race.track.minX), sy = mh / (race.track.maxY - race.track.minY);
  ctx.strokeStyle = '#8a97a8'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  race.track.pts.forEach((p, i) => {
    const px = mx + (p.x - race.track.minX) * sx, py = my + (p.y - race.track.minY) * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  const dot = (x, y, colour, r) => {
    ctx.fillStyle = colour; ctx.beginPath();
    ctx.arc(mx + (x - race.track.minX) * sx, my + (y - race.track.minY) * sy, r, 0, 6.283); ctx.fill();
  };
  for (const r of race.rivals) dot(r.x, r.y, r.colour, 4);
  dot(car.x, car.y, '#ffffff', 6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mx + (car.x - race.track.minX) * sx, my + (car.y - race.track.minY) * sy, 8, 0, 6.283); ctx.stroke();
  // Off-track warning
  if (car.offTrack && Math.abs(car.speed) > 60) {
    ctx.fillStyle = '#ff5a3c'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW!', W / 2, 120);
  }
  // Countdown / messages
  if (race.countdown > 0) {
    ctx.fillStyle = 'rgba(10,16,26,0.6)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 120px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(race.countdown > 1 ? String(Math.ceil(race.countdown) - 1) : 'GO!', W / 2, H / 2 + 40);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${race.track.name} — ${race.track.laps} laps`, W / 2, H / 2 + 100);
  }
  if (race.message) {
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(race.message, W / 2, 150);
  }
  if (race.finished) {
    ctx.fillStyle = 'rgba(10,16,26,0.72)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(race.finishTitle, W / 2, H / 2 - 60);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`Finished P${race.position} of 4  ·  ${fmtTime(race.finishTime)}`, W / 2, H / 2 - 10);
    ctx.fillText(`+${race.pointsEarned} championship points  ·  +${race.coinsEarned} coins`, W / 2, H / 2 + 34);
    ctx.font = '20px sans-serif'; ctx.fillStyle = '#9fb2c8';
    ctx.fillText('Press ENTER for the next race — or click Continue', W / 2, H / 2 + 90);
  }
}

export function fmtTime(s) {
  if (s == null || !isFinite(s)) return '0:00.0';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

// Camera: follow the car, clamped to the track bounds, zoomed to show the road ahead.
export function cameraFor(car, scale) {
  const vw = W / scale, vh = H / scale;
  let cx = car.x + Math.cos(car.angle) * 90 - vw / 2;
  let cy = car.y + Math.sin(car.angle) * 90 - vh / 2;
  cx = Math.max(-160, Math.min(1480 + 160 - vw, cx));
  cy = Math.max(-160, Math.min(900 + 160 - vh, cy));
  return { x: cx, y: cy, scale };
}

export { W, H };
