// Flight physics: one arcade step of the mail plane. Throttle builds speed,
// pitch trades speed for height, the wing stalls when it gets slow, wind
// pushes the plane sideways and thermals lift it. Nothing here is a sim:
// it is tuned to feel like flying and to be winnable by steering.

import { PLANE, FUEL_BURN, STORM_DAMAGE, STEP } from './config.js';

/** Fresh flight state for a route, aircraft and difficulty. */
export function newFlight(route, aircraft, difficulty) {
  return {
    route,
    aircraft,
    difficulty,
    x: 60,
    y: 260,
    speed: 34,
    pitch: 0,
    throttle: 0.55,
    fuel: aircraft.tank * difficulty.fuel,
    damage: 0,
    rings: 0,
    score: 0,
    time: 0,
    landed: false,
    crashed: false,
    crashCause: '',
    stalled: false,
    inThermal: false,
    inStorm: false,
    wind: 0,
    maxAlt: 260,
    pacerX: 60,
    beatPacer: false,
  };
}

/** One 60 Hz step. Returns an event string when something happened. */
export function stepFlight(f, world, input, dt) {
  const ac = f.aircraft;
  const d = f.difficulty;
  f.time += dt;

  // --- Controls: throttle on Left/Right (or A/D), pitch on Up/Down (or W/S).
  if (input.held('ArrowRight', 'KeyD')) f.throttle = Math.min(1, f.throttle + 0.9 * dt);
  if (input.held('ArrowLeft', 'KeyA')) f.throttle = Math.max(0, f.throttle - 0.9 * dt);
  let pitchIn = 0;
  if (input.held('ArrowUp', 'KeyW')) pitchIn = 1;
  if (input.held('ArrowDown', 'KeyS')) pitchIn = -1;
  const turnRate = ac.turn * (f.speed > PLANE.stallSpeed ? 1 : 0.45);
  f.pitch += pitchIn * PLANE.pitchRate * turnRate * dt;
  f.pitch = Math.max(-PLANE.maxPitch, Math.min(PLANE.maxPitch, f.pitch));

  // --- Wind and thermals: the valley is alive and pushes back.
  f.wind = world.windAt(f.x, f.time);
  const lift = world.thermalAt(f.x);
  f.inThermal = lift > 3;
  const headwind = f.wind; // positive wind blows against the plane (from the east)

  // --- Speed: thrust minus drag minus the cost of climbing.
  const thrust = f.fuel > 0 ? f.throttle * ac.thrust : 0;
  const climbBleed = Math.max(0, Math.sin(f.pitch)) * PLANE.climbCost;
  f.speed += (thrust - PLANE.drag * f.speed - climbBleed) * dt;
  f.speed = Math.max(0, Math.min(ac.maxSpeed, f.speed));

  // --- Stall: too slow and the wing quits; the nose drops and she sinks.
  f.stalled = f.speed < PLANE.stallSpeed;
  if (f.stalled) {
    f.pitch = Math.max(f.pitch - 0.5 * dt, -PLANE.maxPitch);
  }

  // --- Motion: forward along the pitch, wind across, thermals up.
  const vx = f.speed * Math.cos(f.pitch) - headwind;
  let vy = f.speed * Math.sin(f.pitch) + lift;
  if (f.stalled) vy -= PLANE.sinkRate * dt * 8;
  f.x += vx * dt;
  f.y += vy * dt;
  f.y = Math.min(f.y, 980);
  if (f.y > f.maxAlt) f.maxAlt = f.y;

  // --- Fuel: throttle drinks it; rings give a little back.
  f.fuel = Math.max(0, f.fuel - FUEL_BURN * f.throttle * dt * (ac.tank > 1 ? 1.15 : 1));

  // --- Storm cells: damage and a hard shove while inside one.
  f.inStorm = false;
  for (const s of world.storms) {
    s.x += s.vx * dt;
    const dx = f.x - s.x;
    const dy = f.y - s.y;
    if (dx * dx + dy * dy < s.r * s.r) {
      f.inStorm = true;
      f.damage = Math.min(100, f.damage + STORM_DAMAGE * dt);
      f.pitch += (Math.sin(f.time * 7) * 0.25) * dt;
      if (Math.random() < dt * 0.4) s.flash = 0.12;
    }
    if (s.flash > 0) s.flash -= dt;
  }
  if (f.damage >= 100) {
    f.crashed = true;
    f.crashCause = 'Storm damage tore the engine apart';
    return 'crash';
  }

  // --- Rings: fly through one and it counts, pays and refuels a little.
  for (const ring of world.rings) {
    if (ring.taken) continue;
    const dx = f.x - ring.x;
    const dy = f.y - ring.y;
    if (dx * dx + dy * dy < ring.r * ring.r) {
      ring.taken = true;
      f.rings += 1;
      f.score += PLANE.ringScore;
      f.fuel = Math.min(ac.tank, f.fuel + PLANE.ringFuel);
      return 'ring';
    }
  }

  // --- The pacer: a rival courier flying the par pace, drawn as a ghost.
  const parSpeed = f.route.length / (f.route.par * d.par);
  f.pacerX += parSpeed * dt;
  if (!f.beatPacer && f.pacerX > f.route.length) f.beatPacer = false;

  // --- Ground: the runway forgives a gentle touchdown, the hills do not.
  const ground = world.height(f.x);
  const onRunway = f.x >= world.runwayX && f.x <= world.runwayX + 420;
  if (f.y <= ground + 2) {
    if (onRunway && Math.abs(f.pitch) < 0.18 && f.speed < 46 && vy > -14) {
      f.landed = true;
      f.y = ground + 2;
      return 'land';
    }
    f.crashed = true;
    f.crashCause = onRunway
      ? 'Too fast and too steep for the runway'
      : 'Flown into the hillside';
    return 'crash';
  }
  if (f.x < 0) f.x = 0;
  return null;
}

/** Score at landing: rings, time against par, the pacer, and fuel left. */
export function landingScore(f) {
  const par = f.route.par * f.difficulty.par;
  const timeBonus = Math.max(0, Math.round((par - f.time) * 8));
  const pacerBonus = f.x >= f.route.length - 420 && f.pacerX < f.route.length ? PLANE.pacerBonus : 0;
  const fuelBonus = Math.round(f.fuel * 200);
  const damagePenalty = Math.round(f.damage * 2);
  return {
    timeBonus,
    pacerBonus,
    fuelBonus,
    damagePenalty,
    total: PLANE.landingBonus + timeBonus + pacerBonus + fuelBonus - damagePenalty,
  };
}

/** Stars for a finished route: all rings, at par or faster, no damage. */
export function starsFor(f, bonus) {
  let stars = 1;
  if (f.rings === f.route.rings) stars += 1;
  if (f.time <= f.route.par * f.difficulty.par && f.damage < 1) stars += 1;
  return stars;
}
