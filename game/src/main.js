// main.js — bootstrap and the frame loop: input, screen dispatch, the clock.
// Sunridge GP: 6 tracks, 3 cups, 4 upgrades, slipstream racing.
import { newGame, updateRace, drawMenu, drawGarage, drawStandings, drawHowTo, drawRace, handleClick, advanceAfterRace, toggleMute } from './game.js';
import { stageShot } from './shots.js';
import { W, H } from './render.js';
import { ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.has('shot');

const game = newGame();
let shotName = null;
if (shotMode) shotName = stageShot(game, params);

const keys = {};
const input = {
  get up() { return keys['ArrowUp'] || keys['KeyW']; },
  get down() { return keys['ArrowDown'] || keys['KeyS']; },
  get left() { return keys['ArrowLeft'] || keys['KeyA']; },
  get right() { return keys['ArrowRight'] || keys['KeyD']; },
  get boost() { return keys['Space']; },
};

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape' && game.screen !== 'menu') { game.screen = 'menu'; game.race = null; }
  if (e.code === 'Enter' && game.screen === 'race' && game.race && game.race.finished) advanceAfterRace(game);
  ensureAudio();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('click', (e) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  if (game.screen === 'race' && game.race && game.race.finished) { advanceAfterRace(game); return; }
  handleClick(game, x, y);
});

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (game.screen === 'menu') drawMenu(ctx, game);
  else if (game.screen === 'garage') drawGarage(ctx, game);
  else if (game.screen === 'standings') drawStandings(ctx, game);
  else if (game.screen === 'howto') drawHowTo(ctx, game);
  else if (game.screen === 'race') drawRace(ctx, game);
  const race = game.race;
  const line = game.screen === 'race' && race
    ? `${race.track.name}, lap ${Math.min(race.car.lap, race.track.laps)} of ${race.track.laps}, position ${race.position} of 4, ${Math.round(Math.abs(race.car.speed) * 0.55)} kilometres per hour`
    : game.screen === 'menu' ? 'Sunridge GP menu. Choose a cup to race, or open the upgrade garage.'
    : 'Sunridge GP';
  if (statusEl.textContent !== line) statusEl.textContent = line;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode && game.screen === 'race' && game.race) updateRace(game, input, dt);
  draw();
  requestAnimationFrame(frame);
}
if (shotMode) {
  // One staged frame, then keep rendering it (no simulation) for the screenshot.
  draw();
  document.title = `Sunridge GP — shot ${shotName}`;
} else {
  requestAnimationFrame(frame);
}
