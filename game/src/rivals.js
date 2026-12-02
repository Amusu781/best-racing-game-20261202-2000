// rivals.js — the three AI drivers. Each follows the racing line with its own
// skill, wobble and lane, and eases off when the player is far ahead so races
// stay close without ever feeling scripted.
import { pointAt } from './tracks.js';

export const RIVAL_DEFS = [
  { name: 'Mara Voss', colour: '#ff4d6d', skill: 0.97, lane: -26 },
  { name: 'Tunde Okafor', colour: '#37b6ff', skill: 0.93, lane: 24 },
  { name: 'Lena Kaur', colour: '#ffd23e', skill: 0.89, lane: 0 },
];

export function makeRivals(track) {
  return RIVAL_DEFS.map((def, i) => {
    const start = pointAt(track.pts, track.cum, track.length, -34 * (i + 1));
    return {
      ...def, x: start.x, y: start.y, angle: start.angle,
      dist: track.length - 34 * (i + 1), speed: 0, lap: 1,
      totalProgress: -34 * (i + 1), travelled: -34 * (i + 1), wobble: Math.random() * 6.28,
      finished: false, finishTime: 0,
    };
  });
}

export function updateRivals(rivals, track, playerProgress, dt, t) {
  for (const r of rivals) {
    if (r.finished) continue;
    // Rubber band: a rival far behind the player finds a little extra pace.
    const gap = playerProgress - r.totalProgress;
    const band = gap > 500 ? 1.06 : gap < -500 ? 0.94 : 1;
    const target = 330 * r.skill * band;
    r.speed += (target - r.speed) * Math.min(1, dt * 1.4);
    r.dist += r.speed * dt;
    r.travelled += r.speed * dt;
    if (r.dist >= track.length) { r.dist -= track.length; r.lap++; }
    const wob = Math.sin(t * 0.7 + r.wobble) * 10;
    const p = pointAt(track.pts, track.cum, track.length, r.dist);
    const nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
    const lane = r.lane + wob;
    const tx = p.x + nx * lane, ty = p.y + ny * lane;
    r.angle = Math.atan2(ty - r.y, tx - r.x);
    r.x = tx; r.y = ty;
    r.totalProgress = r.travelled;
  }
}
