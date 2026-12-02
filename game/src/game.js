// game.js — the campaign: cups, championship points, coins, the upgrade garage,
// race flow from green light to finish line, and every menu screen.
import { TRACKS, CUPS, POINTS_TABLE, nearestOnTrack, decorationsFor } from './tracks.js';
import { makeCar, updateCar, updateSlipstream, carStats } from './car.js';
import { makeRivals, updateRivals } from './rivals.js';
import { drawHUD, drawTrack, drawCar, cameraFor, fmtTime, W, H } from './render.js';
import { ensureAudio, setEngine, playCoin, playBoost, playCount, playFinish, playBump, toggleMute, isMuted } from './audio.js';

const SAVE_KEY = 'sunridge-gp-save-v1';
export const UPGRADES = [
  { id: 'engine', name: 'Engine', desc: '+top speed & acceleration', base: 40 },
  { id: 'tyres', name: 'Tyres', desc: '+grip on corners', base: 40 },
  { id: 'handling', name: 'Handling', desc: '+turn rate & control', base: 40 },
  { id: 'boost', name: 'Boost', desc: '+slipstream surge power', base: 40 },
];
const MAX_LEVEL = 5;

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fresh save */ }
  return { coins: 60, upgrades: { engine: 0, tyres: 0, handling: 0, boost: 0 }, cupPoints: [0, 0, 0], bestLap: {}, unlocked: 0, cupDone: [false, false, false] };
}
function storeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ } }

export function newGame() {
  const save = loadSave();
  return {
    screen: 'menu', save,
    get coins() { return this.save.coins; },
    get cupPoints() { return this.save.cupPoints.reduce((a, b) => a + b, 0); },
    get bestLap() { return this.save.bestLap; },
    cup: 0, trackIndex: 0, race: null, buttons: [], standings: null, message: '',
  };
}

export function startRace(game, cup, trackIndex) {
  const track = TRACKS[CUPS[cup].tracks[trackIndex]];
  const car = makeCar(track, game.save.upgrades);
  const rivals = makeRivals(track);
  game.cup = cup; game.trackIndex = trackIndex;
  game.race = {
    track, car, rivals, time: 0, countdown: 3.2, lastCount: 4,
    coinsTaken: new Set(), coinsEarned: 0, pointsEarned: 0,
    finished: false, finishTime: 0, finishTitle: '', position: 4,
    message: '', messageT: 0, decorations: decorationsFor(track),
    particles: [], lapStart: 0, lapShown: 1, bestLapThisRace: null, t: 0,
  };
  game.screen = 'race';
  ensureAudio();
}

function racePosition(race) {
  const all = [{ p: race.car.totalProgress, me: true }, ...race.rivals.map((r) => ({ p: r.totalProgress, me: false }))];
  all.sort((a, b) => b.p - a.p);
  return all.findIndex((a) => a.me) + 1;
}

export function updateRace(game, input, dt) {
  const race = game.race;
  if (!race) return;
  race.t += dt;
  if (race.countdown > 0) {
    race.countdown -= dt;
    const c = Math.ceil(race.countdown);
    if (c !== race.lastCount && c >= 0) { race.lastCount = c; playCount(c === 0); }
    if (race.countdown <= 0) { race.message = 'GO!'; race.messageT = 1; }
    return;
  }
  if (race.finished) { setEngine(0, false); return; }
  race.time += dt;
  const car = race.car;
  const near = nearestOnTrack(race.track, car.x, car.y);
  const wasOff = car.offTrack;
  updateCar(car, input, near, dt, race.track);
  if (car.offTrack && !wasOff) playBump();
  if (updateSlipstream(car, race.rivals, input, dt)) { playBoost(); race.message = 'SLIPSTREAM SURGE!'; race.messageT = 1.2; }
  updateRivals(race.rivals, race.track, car.totalProgress, dt, race.t);
  race.position = racePosition(race);
  // Coins on the racing line
  race.track.coins.forEach((c, i) => {
    if (race.coinsTaken.has(i)) return;
    if (Math.hypot(c.x - car.x, c.y - car.y) < 30) {
      race.coinsTaken.add(i); race.coinsEarned += 10; playCoin();
      race.particles.push({ x: c.x, y: c.y, life: 0.5, kind: 'coin' });
    }
  });
  // Boost pads
  for (const b of race.track.boosts) {
    if (Math.hypot(b.x - car.x, b.y - car.y) < 34 && car.boost <= 0) {
      car.boost = 1.4; playBoost(); race.message = 'BOOST PAD!'; race.messageT = 1;
    }
  }
  // Dust when off track
  if (car.offTrack && Math.abs(car.speed) > 80 && Math.random() < 0.5) {
    race.particles.push({ x: car.x - Math.cos(car.angle) * 18, y: car.y - Math.sin(car.angle) * 18, life: 0.6, kind: 'dust' });
  }
  race.particles = race.particles.filter((p) => (p.life -= dt) > 0);
  if (race.messageT > 0) race.messageT -= dt;
  if (race.messageT <= 0) race.message = '';
  // Lap timing: each completed lap is timed on its own.
  if (car.lap !== race.lapShown) {
    const lapTime = race.time - race.lapStart;
    if (lapTime > 5 && (race.bestLapThisRace === null || lapTime < race.bestLapThisRace)) race.bestLapThisRace = lapTime;
    race.lapStart = race.time;
    race.lapShown = car.lap;
  }
  // Finish
  if (car.lap > race.track.laps && !car.finished) {
    car.finished = true;
    race.finished = true;
    race.finishTime = race.time;
    race.position = racePosition(race);
    race.pointsEarned = POINTS_TABLE[race.position - 1];
    game.save.cupPoints[game.cup] += race.pointsEarned;
    game.save.coins += race.coinsEarned;
    const lapTime = race.time - race.lapStart;
    if (lapTime > 5 && (race.bestLapThisRace === null || lapTime < race.bestLapThisRace)) race.bestLapThisRace = lapTime;
    const id = race.track.id;
    if (race.bestLapThisRace !== null && (!game.save.bestLap[id] || race.bestLapThisRace < game.save.bestLap[id])) game.save.bestLap[id] = Math.round(race.bestLapThisRace * 10) / 10;
    storeSave(game.save);
    race.finishTitle = race.position === 1 ? '🏁 YOU WIN!' : `Finished P${race.position}`;
    playFinish();
  }
  setEngine(car.speed, car.boost > 0);
}

export function advanceAfterRace(game) {
  const cup = CUPS[game.cup];
  if (game.trackIndex + 1 < cup.tracks.length) {
    startRace(game, game.cup, game.trackIndex + 1);
  } else {
    game.save.cupDone[game.cup] = true;
    if (game.cup + 1 < CUPS.length && game.save.unlocked < game.cup + 1) game.save.unlocked = game.cup + 1;
    storeSave(game.save);
    game.standings = { cup: game.cup, points: game.save.cupPoints[game.cup] };
    game.screen = 'standings';
    game.race = null;
  }
}

// ---- drawing: menus -------------------------------------------------------

function button(ctx, game, x, y, w, h, label, action, opts = {}) {
  game.buttons.push({ x, y, w, h, action });
  ctx.fillStyle = opts.disabled ? '#3a4556' : opts.accent || '#ffb02e';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.fillStyle = opts.disabled ? '#8a97a8' : '#141a24';
  ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function titleBar(ctx, text, sub) {
  ctx.fillStyle = '#101725';
  ctx.fillRect(0, 0, W, 118);
  ctx.fillStyle = '#ffb02e'; ctx.fillRect(0, 118, W, 4);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, 40, 62);
  ctx.fillStyle = '#9fb2c8'; ctx.font = '20px sans-serif';
  ctx.fillText(sub, 40, 98);
}

export function drawMenu(ctx, game) {
  game.buttons = [];
  ctx.fillStyle = '#16283a'; ctx.fillRect(0, 0, W, H);
  // Decorative track ribbon
  ctx.strokeStyle = '#2c3e55'; ctx.lineWidth = 46; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(80, 700); ctx.bezierCurveTo(300, 560, 500, 760, 760, 680); ctx.bezierCurveTo(1020, 600, 1120, 740, 1220, 660);
  ctx.stroke();
  ctx.strokeStyle = '#46586e'; ctx.lineWidth = 34; ctx.stroke();
  titleBar(ctx, 'SUNRIDGE GP', '6 tracks · 3 cups · 4 upgrades · slipstream racing');
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`Coins: ${game.save.coins}   ·   Championship points: ${game.cupPoints}   ·   M mute`, 40, 168);
  ctx.fillStyle = '#9fb2c8'; ctx.font = '19px sans-serif';
  ctx.fillText('Drive with WASD or arrow keys · SPACE for slipstream boost · click a cup to race', 40, 196);
  CUPS.forEach((cup, i) => {
    const x = 40 + i * 410, y = 230, w = 380, h = 300;
    const locked = i > game.save.unlocked;
    ctx.fillStyle = locked ? '#232e3f' : '#1d2c42';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = cup.colour; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = cup.colour; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(cup.name, x + 24, y + 52);
    ctx.fillStyle = '#ffffff'; ctx.font = '19px sans-serif';
    cup.tracks.forEach((ti, j) => {
      const t = TRACKS[ti];
      ctx.fillText(`${j + 1}. ${t.name} — ${t.laps} laps`, x + 24, y + 96 + j * 30);
    });
    ctx.fillStyle = '#9fb2c8'; ctx.font = '17px sans-serif';
    ctx.fillText(locked ? '🔒 Win the previous cup to unlock' : game.save.cupDone[i] ? `✓ Cup complete — ${game.save.cupPoints[i]} pts` : `${game.save.cupPoints[i]} pts so far`, x + 24, y + 190);
    button(ctx, game, x + 24, y + 220, w - 48, 52, locked ? 'LOCKED' : 'RACE THIS CUP', { type: 'cup', cup: i }, { disabled: locked });
  });
  button(ctx, game, 40, 570, 380, 56, 'UPGRADE GARAGE', { type: 'garage' }, { accent: '#37b6ff' });
  button(ctx, game, 450, 570, 380, 56, 'HOW TO PLAY', { type: 'howto' }, { accent: '#2fbf71' });
  ctx.fillStyle = '#9fb2c8'; ctx.font = '17px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Draft behind a rival to charge SLIPSTREAM, then press SPACE for a surge.', 40, 670);
  ctx.fillText('Coins on the racing line buy engine, tyres, handling and boost upgrades.', 40, 696);
  ctx.fillText('Win cups to unlock the next one. Best lap on each track is saved.', 40, 722);
  if (game.message) {
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 22px sans-serif';
    ctx.fillText(game.message, 40, 760);
  }
}

export function drawGarage(ctx, game) {
  game.buttons = [];
  ctx.fillStyle = '#16283a'; ctx.fillRect(0, 0, W, H);
  titleBar(ctx, 'UPGRADE GARAGE', `Coins: ${game.save.coins} — upgrades apply to every race`);
  UPGRADES.forEach((u, i) => {
    const y = 160 + i * 110, x = 40, w = 1200, h = 92;
    const level = game.save.upgrades[u.id];
    const cost = u.base * (level + 1);
    ctx.fillStyle = '#1d2c42';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(u.name, x + 24, y + 38);
    ctx.fillStyle = '#9fb2c8'; ctx.font = '18px sans-serif';
    ctx.fillText(u.desc, x + 24, y + 68);
    for (let p = 0; p < MAX_LEVEL; p++) {
      ctx.fillStyle = p < level ? '#ffb02e' : '#33445c';
      ctx.beginPath(); ctx.roundRect(x + 330 + p * 34, y + 28, 26, 26, 6); ctx.fill();
    }
    const maxed = level >= MAX_LEVEL;
    const afford = game.save.coins >= cost;
    button(ctx, game, x + w - 260, y + 22, 230, 48, maxed ? 'MAXED OUT' : `BUY — ${cost} coins`, { type: 'buy', id: u.id }, { disabled: maxed || !afford, accent: '#2fbf71' });
  });
  button(ctx, game, 40, 640, 300, 56, '← BACK TO MENU', { type: 'menu' }, { accent: '#37b6ff' });
  const st = carStats(game.save.upgrades);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`Your car now: top speed ${Math.round(st.topSpeed * 0.55)} km/h · accel ${Math.round(st.accel)} · grip ${st.grip.toFixed(1)} · boost ×${st.boostPower.toFixed(2)}`, 40, 730);
}

export function drawStandings(ctx, game) {
  game.buttons = [];
  ctx.fillStyle = '#16283a'; ctx.fillRect(0, 0, W, H);
  const cup = CUPS[game.standings.cup];
  titleBar(ctx, `${cup.name.toUpperCase()} COMPLETE`, 'Championship standings');
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`You scored ${game.standings.points} championship points in the ${cup.name}.`, 40, 200);
  ctx.font = '22px sans-serif'; ctx.fillStyle = '#9fb2c8';
  ctx.fillText(game.standings.cup + 1 < CUPS.length ? `${CUPS[game.standings.cup + 1].name} is now unlocked!` : 'You have conquered every cup in Sunridge GP!', 40, 250);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CUP POINTS', 40, 320);
  CUPS.forEach((c, i) => {
    ctx.fillStyle = '#9fb2c8'; ctx.font = '20px sans-serif';
    ctx.fillText(`${c.name}: ${game.save.cupPoints[i]} pts${game.save.cupDone[i] ? ' ✓' : ''}`, 40, 360 + i * 34);
  });
  button(ctx, game, 40, 520, 380, 56, 'BACK TO MENU', { type: 'menu' }, { accent: '#37b6ff' });
  if (game.standings.cup + 1 < CUPS.length) {
    button(ctx, game, 450, 520, 380, 56, `RACE ${CUPS[game.standings.cup + 1].name.toUpperCase()}`, { type: 'cup', cup: game.standings.cup + 1 }, { accent: '#ffb02e' });
  }
}

export function drawHowTo(ctx, game) {
  game.buttons = [];
  ctx.fillStyle = '#16283a'; ctx.fillRect(0, 0, W, H);
  titleBar(ctx, 'HOW TO PLAY', 'Sunridge GP — slipstream racing');
  const lines = [
    'W / ↑ — accelerate      S / ↓ — brake      A D / ← → — steer',
    'SPACE — slipstream surge (only when the meter is full)',
    'Draft directly behind a rival to charge the slipstream meter.',
    'Gold coins on the racing line are worth 10 coins each.',
    'Orange »» pads give a free speed boost. Grass slows you down.',
    'Finish a race to earn championship points: 10 for 1st, 6 for 2nd, 4 for 3rd, 2 for 4th.',
    'Spend coins in the garage on engine, tyres, handling and boost.',
    'Win a cup to unlock the next one. Your best lap on each track is saved.',
    'M — mute sound.  ESC — back to the menu.',
  ];
  ctx.fillStyle = '#ffffff'; ctx.font = '21px sans-serif'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, 40, 180 + i * 42));
  button(ctx, game, 40, 620, 300, 56, '← BACK TO MENU', { type: 'menu' }, { accent: '#37b6ff' });
}

export function handleClick(game, x, y) {
  for (const b of game.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      const a = b.action;
      if (a.type === 'cup') startRace(game, a.cup, 0);
      else if (a.type === 'garage') game.screen = 'garage';
      else if (a.type === 'howto') game.screen = 'howto';
      else if (a.type === 'menu') game.screen = 'menu';
      else if (a.type === 'buy') {
        const u = UPGRADES.find((o) => o.id === a.id);
        const level = game.save.upgrades[u.id];
        const cost = u.base * (level + 1);
        if (level < MAX_LEVEL && game.save.coins >= cost) {
          game.save.coins -= cost; game.save.upgrades[u.id]++; storeSave(game.save);
        }
      }
      return true;
    }
  }
  return false;
}

export function drawRace(ctx, game) {
  const race = game.race;
  const cam = cameraFor(race.car, 1.02);
  ctx.save();
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, race.track, race.decorations, race.coinsTaken, race.t);
  for (const r of race.rivals) drawCar(ctx, r.x, r.y, r.angle, r.colour, false, false);
  drawCar(ctx, race.car.x, race.car.y, race.car.angle, '#ff5a3c', true, race.car.boost > 0);
  for (const p of race.particles) {
    ctx.fillStyle = p.kind === 'coin' ? 'rgba(255,207,61,0.9)' : 'rgba(180,160,120,0.7)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 6 * p.life + 3, 0, 6.283); ctx.fill();
  }
  ctx.restore();
  drawHUD(ctx, race, game);
  void fmtTime;
}

export { toggleMute, isMuted };
