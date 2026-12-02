// shots.js — deterministic staging for screenshots (?shot=race|finish|garage|menu).
// It only moves the game's own state into a dense mid-play frame; the render
// is the game's normal draw code, never a mock-up.
import { startRace } from './game.js';
import { pointAt } from './tracks.js';

export function stageShot(game, params) {
  const shot = params.get('shot') || 'race';
  if (shot === 'garage') {
    game.save.coins = 240;
    game.save.upgrades = { engine: 2, tyres: 1, handling: 2, boost: 1 };
    game.screen = 'garage';
    return 'garage';
  }
  if (shot === 'menu') {
    game.save.coins = 130;
    game.save.cupPoints = [16, 0, 0];
    game.screen = 'menu';
    return 'menu';
  }
  if (shot === 'finish') {
    startRace(game, 0, 0);
    const race = game.race;
    race.countdown = 0;
    race.finished = true;
    race.finishTime = 172.4;
    race.finishTitle = '🏁 YOU WIN!';
    race.position = 1;
    race.pointsEarned = 10;
    race.coinsEarned = 60;
    race.time = 172.4;
    race.car.lap = 3;
    race.car.speed = 0;
    // Rivals trail across the line behind the winner, not piled on it.
    const track = race.track;
    race.rivals.forEach((r, i) => {
      const d = track.length - 180 * (i + 1);
      const rp = pointAt(track.pts, track.cum, track.length, d);
      r.x = rp.x; r.y = rp.y; r.angle = rp.angle;
      r.dist = d; r.lap = 3; r.totalProgress = 2 * track.length + d;
    });
    return 'finish';
  }
  // Default: mid-race, lap 2 of 3, P2, high speed, just past the finish line
  // so the chequered line, the car, rivals and the full HUD share one frame.
  startRace(game, 0, 0);
  const race = game.race;
  race.countdown = 0;
  race.time = 74.3;
  race.t = 12;
  const track = race.track;
  const carDist = track.length + 150; // lap 2, just past the line
  const p = pointAt(track.pts, track.cum, track.length, 150);
  race.car.x = p.x; race.car.y = p.y; race.car.angle = p.angle;
  race.car.speed = 372; race.car.lap = 2;
  race.car.totalProgress = carDist; race.car.lastDist = 150;
  race.car.slip = 78;
  race.coinsTaken = new Set([0, 1]);
  race.coinsEarned = 20;
  // Rivals: one just ahead (P1), two behind — a real mid-race fight.
  const ahead = pointAt(track.pts, track.cum, track.length, 300);
  race.rivals[0].x = ahead.x; race.rivals[0].y = ahead.y; race.rivals[0].angle = ahead.angle;
  race.rivals[0].dist = 300; race.rivals[0].lap = 2; race.rivals[0].totalProgress = track.length + 300;
  const b1 = pointAt(track.pts, track.cum, track.length, 60);
  race.rivals[1].x = b1.x; race.rivals[1].y = b1.y - 20; race.rivals[1].angle = b1.angle;
  race.rivals[1].dist = 60; race.rivals[1].lap = 2; race.rivals[1].totalProgress = track.length + 60;
  const b2 = pointAt(track.pts, track.cum, track.length, track.length - 260);
  race.rivals[2].x = b2.x; race.rivals[2].y = b2.y + 20; race.rivals[2].angle = b2.angle;
  race.rivals[2].dist = track.length - 260; race.rivals[2].lap = 1; race.rivals[2].totalProgress = track.length - 260;
  race.position = 2;
  race.message = 'SLIPSTREAM — draft Mara!';
  race.messageT = 99;
  return 'race';
}
