// tracks.js — the six circuits of Sunridge GP: control points, spline sampling,
// distance-along-track geometry, coins and boost pads. No art is copied from
// anywhere: every track is an original layout drawn from these points.
export const TRACK_WIDTH = 92;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Sample a closed Catmull-Rom loop into evenly spaced centreline points.
function sampleLoop(points, step = 14) {
  const raw = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let k = 0; k < 16; k++) raw.push(catmullRom(p0, p1, p2, p3, k / 16));
  }
  const out = [raw[0]];
  let acc = 0;
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    acc += Math.hypot(b.x - a.x, b.y - a.y);
    if (acc >= step) { out.push(b); acc = 0; }
  }
  return out;
}

function buildTrack(def) {
  const pts = sampleLoop(def.points);
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cum[pts.length];
  // Coins sit on the racing line; boost pads sit just after the slowest corners.
  const coins = def.coins.map((t) => pointAt(pts, cum, length, t * length));
  const boosts = def.boosts.map((t) => pointAt(pts, cum, length, t * length));
  return { ...def, pts, cum, length, coins, boosts };
}

export function pointAt(pts, cum, length, dist) {
  let d = ((dist % length) + length) % length;
  let lo = 0, hi = cum.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
  const a = pts[lo], b = pts[(lo + 1) % pts.length];
  const seg = cum[lo + 1] - cum[lo] || 1;
  const f = (d - cum[lo]) / seg;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle: ang };
}

// Nearest centreline distance for a point: returns {dist (along track), off (lateral), angle}.
export function nearestOnTrack(track, x, y) {
  let best = null;
  for (let i = 0; i < track.pts.length; i++) {
    const a = track.pts[i], b = track.pts[(i + 1) % track.pts.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t, py = a.y + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (!best || d < best.d) {
      const along = track.cum[i] + Math.hypot(px - a.x, py - a.y);
      const cross = (x - px) * (-dy) + (y - py) * dx; // signed lateral
      best = { d, dist: along, off: cross / Math.sqrt(len2), angle: Math.atan2(dy, dx) };
    }
  }
  return best;
}

// Deterministic decoration scatter (trees, rocks, stands) from a track seed.
export function decorationsFor(track, count = 90) {
  let s = track.seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 4000) {
    const x = track.minX + rnd() * (track.maxX - track.minX);
    const y = track.minY + rnd() * (track.maxY - track.minY);
    const near = nearestOnTrack(track, x, y);
    if (near.d > TRACK_WIDTH * 0.95 && near.d < 620) out.push({ x, y, kind: rnd() < 0.62 ? 'tree' : rnd() < 0.5 ? 'rock' : 'stand', r: 8 + rnd() * 14 });
  }
  return out;
}

const DEFS = [
  { id: 'meadow', name: 'Meadow Ring', cup: 0, laps: 3, par: 58, grass: '#4d8f3f', ground: '#6db35a', seed: 11,
    minX: -80, minY: -80, maxX: 1480, maxY: 900,
    points: [{ x: 220, y: 180 }, { x: 700, y: 120 }, { x: 1180, y: 180 }, { x: 1330, y: 450 }, { x: 1150, y: 720 }, { x: 700, y: 790 }, { x: 260, y: 720 }, { x: 110, y: 450 }],
    coins: [0.08, 0.22, 0.36, 0.5, 0.63, 0.78, 0.9], boosts: [0.3, 0.72] },
  { id: 'harbour', name: 'Harbour Bend', cup: 0, laps: 3, par: 64, grass: '#3f7d6b', ground: '#57a58c', seed: 23,
    minX: -80, minY: -80, maxX: 1480, maxY: 900,
    points: [{ x: 200, y: 300 }, { x: 420, y: 130 }, { x: 900, y: 130 }, { x: 1060, y: 330 }, { x: 900, y: 430 }, { x: 1250, y: 480 }, { x: 1300, y: 700 }, { x: 800, y: 780 }, { x: 420, y: 760 }, { x: 130, y: 560 }],
    coins: [0.06, 0.18, 0.31, 0.44, 0.57, 0.7, 0.83, 0.94], boosts: [0.25, 0.66] },
  { id: 'canyon', name: 'Canyon Switch', cup: 1, laps: 3, par: 72, grass: '#a8763e', ground: '#c99a5b', seed: 37,
    minX: -80, minY: -80, maxX: 1480, maxY: 900,
    points: [{ x: 180, y: 200 }, { x: 620, y: 120 }, { x: 900, y: 260 }, { x: 760, y: 420 }, { x: 1180, y: 380 }, { x: 1330, y: 600 }, { x: 980, y: 780 }, { x: 560, y: 700 }, { x: 640, y: 520 }, { x: 240, y: 560 }],
    coins: [0.05, 0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88], boosts: [0.2, 0.55, 0.85] },
  { id: 'pine', name: 'Pinewood Loop', cup: 1, laps: 4, par: 70, grass: '#2f6b34', ground: '#4a8f4f', seed: 51,
    minX: -80, minY: -80, maxX: 1480, maxY: 900,
    points: [{ x: 250, y: 150 }, { x: 800, y: 110 }, { x: 1250, y: 220 }, { x: 1100, y: 480 }, { x: 1350, y: 650 }, { x: 900, y: 800 }, { x: 400, y: 780 }, { x: 480, y: 520 }, { x: 120, y: 480 }],
    coins: [0.07, 0.2, 0.33, 0.46, 0.59, 0.72, 0.85, 0.95], boosts: [0.28, 0.62] },
  { id: 'storm', name: 'Storm Coast', cup: 2, laps: 4, par: 78, grass: '#5b6b7a', ground: '#7d93a6', seed: 67,
    minX: -80, minY: -80, maxX: 1480, maxY: 900,
    points: [{ x: 200, y: 180 }, { x: 700, y: 100 }, { x: 1150, y: 160 }, { x: 980, y: 380 }, { x: 1300, y: 420 }, { x: 1150, y: 700 }, { x: 700, y: 790 }, { x: 850, y: 540 }, { x: 420, y: 560 }, { x: 150, y: 700 }],
    coins: [0.05, 0.15, 0.26, 0.38, 0.5, 0.61, 0.73, 0.84, 0.94], boosts: [0.22, 0.5, 0.8] },
  { id: 'ember', name: 'Ember Crown', cup: 2, laps: 5, par: 84, grass: '#7a3b2e', ground: '#a35a44', seed: 83,
    minX: -80, minY: -80, maxX: 1480, maxY: 900,
    points: [{ x: 220, y: 160 }, { x: 650, y: 110 }, { x: 1050, y: 180 }, { x: 850, y: 360 }, { x: 1250, y: 400 }, { x: 1350, y: 640 }, { x: 950, y: 780 }, { x: 550, y: 720 }, { x: 700, y: 480 }, { x: 300, y: 520 }, { x: 130, y: 380 }],
    coins: [0.04, 0.14, 0.25, 0.36, 0.47, 0.58, 0.69, 0.8, 0.9, 0.97], boosts: [0.18, 0.45, 0.7, 0.9] },
];

export const TRACKS = DEFS.map(buildTrack);
export const CUPS = [
  { name: 'Sunrise Cup', tracks: [0, 1], colour: '#ffb02e' },
  { name: 'Thunder Cup', tracks: [2, 3], colour: '#37b6ff' },
  { name: 'Ember Cup', tracks: [4, 5], colour: '#ff5a3c' },
];
export const POINTS_TABLE = [10, 6, 4, 2];
