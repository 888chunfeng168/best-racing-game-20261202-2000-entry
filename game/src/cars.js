// Cars: one physics model for the player and the AI, and the AI brain that
// steers each rival along the racing line, brakes for corners and keeps the
// field close with a little rubber-banding.

import { PHYSICS, WORLD, DRIVERS } from './config.js';
import { pointAt, nearest, curvatureAhead, TRACK_LENGTH } from './track.js';

export function makeCar(driver, slot) {
  return {
    driver,
    slot,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0, // signed, along the car's heading
    vx: 0,
    vy: 0,
    progress: 0, // unwrapped distance along the track
    lap: 1,
    finished: false,
    finishTime: 0,
    lastLapTime: 0,
    bestLap: 0,
    lapStart: 0,
    position: slot + 1,
    nitro: 1, // meter 0..1
    nitroBurn: 0, // seconds of boost left
    nitroCooldown: 0,
    drifting: false,
    offTrack: false,
    touchingWall: false,
    steer: 0,
    throttle: 0,
    wobblePhase: Math.random() * Math.PI * 2,
    lastSample: 0,
  };
}

export function placeOnGrid(cars, rng) {
  // Two columns behind the start line, player at the back of the grid so the
  // first corners are a fight through the field.
  const order = cars.slice();
  const player = order.find((c) => c.driver.player);
  const rest = order.filter((c) => !c.driver.player);
  const shuffled = rest.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const grid = [...shuffled, player];
  grid.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    // Just behind the line, on the straight. Every car launches at the
    // start line's own heading, not the bend behind it, so the whole grid
    // heads down the straight together.
    const back = -20 - row * 42;
    const p = pointAt(back);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    car.x = p.x + nx * col * 26;
    car.y = p.y + ny * col * 26;
    car.angle = pointAt(0).angle;
    car.speed = 0;
    car.vx = 0;
    car.vy = 0;
    car.progress = back;
    car.lastSample = ((back % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
    car.lap = 1;
    car.finished = false;
    car.finishTime = 0;
    car.bestLap = 0;
    car.lapStart = 0;
    car.nitro = 1;
    car.nitroBurn = 0;
  });
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// One physics step. Input is {throttle: 0..1, brake: 0..1, steer: -1..1,
// handbrake: bool}. The car has a velocity vector and a heading; grip pulls
// the velocity toward the heading, and the handbrake loosens that pull so
// the tail steps out.
export function stepCar(car, input, dt) {
  const snap = nearest(car.x, car.y);
  car.offTrack = snap.offTrack;
  const top = car.offTrack ? PHYSICS.offroadTop : PHYSICS.topSpeed;
  const boostTop = top + (car.nitroBurn > 0 ? PHYSICS.nitroBoost : 0);
  const grip = car.offTrack
    ? PHYSICS.offroadGrip
    : input.handbrake
      ? PHYSICS.driftGrip
      : PHYSICS.grip;
  car.drifting = input.handbrake && Math.abs(car.speed) > 180;

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;

  if (input.throttle > 0) {
    car.speed += PHYSICS.accel * input.throttle * dt;
  }
  if (input.brake > 0) {
    car.speed -= PHYSICS.brake * input.brake * dt * (forwardSpeed > 5 ? 1 : 0.45);
  }
  if (input.throttle <= 0 && input.brake <= 0) {
    car.speed -= car.speed * 0.55 * dt; // coasting drag
  }
  // Quadratic drag caps the speed without a hard clamp.
  car.speed -= car.speed * Math.abs(car.speed) * PHYSICS.drag * 0.00045 * dt * 60;
  if (car.speed > boostTop) car.speed = Math.max(boostTop, car.speed - PHYSICS.brake * dt);
  if (car.speed < -PHYSICS.reverseTop) car.speed = -PHYSICS.reverseTop;

  // Steering bites harder the slower you go, and reverses when reversing.
  const steerAuthority = clamp(Math.abs(car.speed) / 140, 0, 1);
  const steerSign = car.speed >= 0 ? 1 : -1;
  car.steer += (input.steer - car.steer) * Math.min(1, dt * 10);
  car.angle += car.steer * PHYSICS.steerRate * steerAuthority * steerSign * dt;

  // Rebuild the velocity from heading and speed, then let grip blend the
  // old velocity toward it: that blend is the slide.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const blend = clamp(grip * dt, 0, 1);
  car.vx = car.vx + (nx * car.speed - car.vx) * blend;
  car.vy = car.vy + (ny * car.speed - car.vy) * blend;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Walls: the ridge loop is fenced. A car that reaches the fence is pushed
  // back inside and only the velocity pointing into the wall is removed, so
  // the car scrapes along it instead of stopping dead. The speed scrub
  // happens once per hit, when the car first touches the wall, not every
  // frame it rides along it.
  const after = nearest(car.x, car.y);
  const fence = WORLD.trackWidth / 2 + 34;
  if (Math.abs(after.lateral) > fence) {
    const p = pointAt(after.distance);
    const side = after.lateral > 0 ? 1 : -1;
    const over = Math.abs(after.lateral) - fence;
    car.x -= -Math.sin(p.angle) * side * over;
    car.y -= Math.cos(p.angle) * side * over;
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const outward = (car.vx * nx + car.vy * ny) * side;
    if (outward > 0) {
      car.vx -= nx * side * outward;
      car.vy -= ny * side * outward;
      if (!car.touchingWall && outward > 80) car.speed *= 0.82;
      // The wall guides the car: while it pushes into the fence, ease its
      // heading toward the track's direction, so a car that arrives at a
      // corner too fast scrapes around it instead of wedging in the pocket.
      if (car.speed > 30) {
        let diff = p.angle - car.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-1.6 * dt, Math.min(1.6 * dt, diff));
        car.angle += turn;
      }
    }
    car.touchingWall = true;
    // True speed after the projection, so the HUD and the steering
    // authority agree with how fast the car is really moving.
    const along = car.vx * Math.cos(p.angle) + car.vy * Math.sin(p.angle);
    const mag = Math.hypot(car.vx, car.vy);
    car.speed = Math.max(-PHYSICS.reverseTop, Math.min(along >= 0 ? mag : -mag, PHYSICS.topSpeed + PHYSICS.nitroBoost));
  } else {
    car.touchingWall = false;
  }

  // Progress along the track, unwrapped so laps just fall out of it.
  const now = nearest(car.x, car.y);
  let delta = now.distance - car.lastSample;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  if (Math.abs(delta) < 200) car.progress += delta;
  car.lastSample = now.distance;
  const lap = Math.floor(car.progress / TRACK_LENGTH) + 1;
  car.lap = Math.max(1, lap);

  if (car.nitroBurn > 0) car.nitroBurn -= dt;
  if (car.nitroCooldown > 0) car.nitroCooldown -= dt;
  if (!car.offTrack && car.nitro < 1) {
    car.nitro = Math.min(1, car.nitro + PHYSICS.nitroRefill * dt);
  }
}

// The AI brain: chase a point ahead on the racing line, brake when the
// corner ahead is sharp, and ease off when it has pulled too far clear of
// the player so the field stays close for the whole race.
export function aiInput(car, raceTime, playerProgress) {
  const look = 90 + Math.abs(car.speed) * 0.42;
  const wobble = Math.sin(raceTime * 0.9 + car.wobblePhase) * 14 * car.driver.wobble;
  const target = pointAt(car.progress + look);
  const tx = target.x + -Math.sin(target.angle) * wobble;
  const ty = target.y + Math.cos(target.angle) * wobble;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = clamp(diff * 2.2, -1, 1);

  // Brake early for corners: the sharper the bend ahead, the lower the
  // speed the driver will carry into it.
  const bend = curvatureAhead(car.progress + 60, 170);
  const cornerSpeed = 560 - Math.min(1, bend * 1.15) * 330;
  let throttle = 1;
  let brake = 0;
  if (Math.abs(car.speed) > cornerSpeed) {
    throttle = 0.25;
    brake = 0.85;
  }
  if (Math.abs(diff) > 1.1) {
    throttle = 0.4;
    brake = 0.4;
  }

  // Rubber band: a rival far behind the player gets a nudge, one far ahead
  // lifts a little, so nobody runs away with it.
  const gap = playerProgress - car.progress;
  const skill = car.driver.skill * (gap > 700 ? 1.035 : gap < -700 ? 0.965 : 1);
  if (Math.abs(car.speed) > 560 * skill && throttle > 0) throttle = 0.55;

  return { throttle, brake, steer, handbrake: false };
}

// Gentle car-to-car shove so rivals don't ghost through each other.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        const swap = (a.speed + b.speed) / 2;
        a.speed = a.speed * 0.92 + swap * 0.08;
        b.speed = b.speed * 0.92 + swap * 0.08;
      }
    }
  }
}

export function drivers() {
  return DRIVERS;
}
