// car.js — the player's car: arcade physics with grip, drift and the
// slipstream boost. Upgrades (engine / tyres / handling / boost) scale it.
export function makeCar(track, upgrades) {
  const start = track.pts[0];
  const next = track.pts[1];
  const angle = Math.atan2(next.y - start.y, next.x - start.x);
  return {
    x: start.x, y: start.y, angle, speed: 0,
    lap: 1, totalProgress: 0, lastDist: 0, finished: false, finishTime: 0,
    boost: 0, slip: 0, slipReady: false, offTrack: false, drift: 0,
    upgrades,
  };
}

export function carStats(upgrades) {
  return {
    topSpeed: 400 + upgrades.engine * 38,        // px/s
    accel: 250 + upgrades.engine * 34,
    grip: 2.6 + upgrades.tyres * 0.35,           // steering authority
    handling: 1 + upgrades.handling * 0.12,      // turn rate
    boostPower: 1.45 + upgrades.boost * 0.12,
  };
}

// dt seconds; input {up, down, left, right, boost}; near = nearestOnTrack result.
export function updateCar(car, input, near, dt, track) {
  const st = carStats(car.upgrades);
  const onRoad = Math.abs(near.off) < 46;
  car.offTrack = !onRoad;
  let top = st.topSpeed * (onRoad ? 1 : 0.52);
  if (car.boost > 0) { top *= st.boostPower; car.boost -= dt; }
  if (input.up) car.speed += st.accel * dt * (onRoad ? 1 : 0.55);
  if (input.down) car.speed -= st.accel * 0.9 * dt;
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * 60 * dt;
  car.speed = Math.max(-120, Math.min(top, car.speed));
  if (Math.abs(car.speed) < 4 && !input.up) car.speed = 0;

  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const turn = steer * 2.5 * st.handling * speedFactor * (car.speed < 0 ? -1 : 1) * (onRoad ? 1 : 0.55);
  car.angle += turn * dt;
  // Drift: hard steering at speed slides the car sideways a touch.
  car.drift = steer !== 0 && Math.abs(car.speed) > 260 ? 0.35 : Math.max(0, car.drift - dt * 2);
  const slide = car.drift * steer * 26 * dt;
  car.x += Math.cos(car.angle) * car.speed * dt - Math.sin(car.angle) * slide;
  car.y += Math.sin(car.angle) * car.speed * dt + Math.cos(car.angle) * slide;

  // Lap progress: nearest distance along the track, unwrapped across the line.
  let d = near.dist;
  let delta = d - car.lastDist;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  car.totalProgress += delta;
  car.lastDist = d;
  const lap = Math.floor(car.totalProgress / track.length) + 1;
  if (lap !== car.lap) car.lap = lap;
  return car;
}

// Slipstream: drafting directly behind a rival (within 90px, same heading)
// charges the meter; full meter + boost key = a surge.
export function updateSlipstream(car, rivals, input, dt) {
  let drafting = false;
  for (const r of rivals) {
    const dx = r.x - car.x, dy = r.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 110 && dist > 18) {
      const ahead = Math.cos(car.angle) * dx + Math.sin(car.angle) * dy;
      if (ahead > 0) { drafting = true; break; }
    }
  }
  if (drafting && car.speed > 180) car.slip = Math.min(100, car.slip + 42 * dt);
  else car.slip = Math.max(0, car.slip - 14 * dt);
  car.slipReady = car.slip >= 100;
  if (input.boost && car.slipReady && car.boost <= 0) {
    car.boost = 1.6; car.slip = 0; car.slipReady = false;
    return true;
  }
  return false;
}
