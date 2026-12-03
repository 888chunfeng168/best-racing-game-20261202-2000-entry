// The race itself: states, laps, positions, nitro pads, and the particles
// (skid marks, dust, sparks) that make speed visible in the frame.

import { WORLD, PHYSICS, NITRO_PADS, DRIVERS } from './config.js';
import { makeCar, placeOnGrid, stepCar, aiInput, separateCars } from './cars.js';
import { TRACK_LENGTH } from './track.js';
import { mulberry32 } from './random.js';

export const STATES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

export function newRace(seed) {
  const rng = mulberry32(seed);
  const cars = DRIVERS.map((d, i) => makeCar(d, i));
  placeOnGrid(cars, rng);
  return {
    seed,
    state: STATES.TITLE,
    time: 0, // race clock, runs only while racing
    countdown: 0, // seconds left on the start lights
    countdownShown: 4,
    cars,
    player: cars.find((c) => c.driver.player),
    pads: NITRO_PADS.map((f) => ({ at: f * TRACK_LENGTH, lit: true })),
    skids: [], // {x1,y1,x2,y2,life}
    puffs: [], // {x,y,vx,vy,life,size,colour}
    sparks: [], // {x,y,vx,vy,life}
    messages: [], // {text, life} floating notices
    results: null, // filled at the finish
    lapFlash: 0, // timer for the LAP 2 / FINAL LAP banner
    flashText: '',
    paused: false,
    bestLap: 0,
    raceOver: false,
  };
}

export function startCountdown(race) {
  race.state = STATES.COUNTDOWN;
  race.countdown = 3.2;
  race.countdownShown = 4;
  race.time = 0;
  race.cars.forEach((c) => {
    c.lapStart = 0;
  });
}

export function backToTitle(race) {
  const fresh = newRace(race.seed);
  Object.keys(fresh).forEach((k) => {
    race[k] = fresh[k];
  });
}

function formatTime(t) {
  if (!t || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export { formatTime };

function finishRace(race) {
  race.state = STATES.FINISHED;
  race.raceOver = true;
  const ordered = race.cars.slice().sort((a, b) => b.progress - a.progress);
  race.results = ordered.map((car, i) => ({
    position: i + 1,
    name: car.driver.name,
    tag: car.driver.tag,
    colour: car.driver.colour,
    time: car.finished ? car.finishTime : null,
    bestLap: car.bestLap,
    player: !!car.driver.player,
  }));
}

// Crossing the line: lap times, the finish, and the banners in between.
function checkLaps(race, car, prevLap) {
  if (car.lap <= prevLap || car.finished) return;
  const lapTime = race.time - car.lapStart;
  car.lapStart = race.time;
  car.lastLapTime = lapTime;
  if (lapTime > 5 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
  if (car.lap > WORLD.laps) {
    car.finished = true;
    car.finishTime = race.time;
    return;
  }
  if (car.driver.player) {
    race.lapFlash = 2.2;
    race.flashText = car.lap === WORLD.laps ? 'FINAL LAP' : `LAP ${car.lap}`;
  }
}

function padHit(race, car) {
  if (car.nitroCooldown > 0 || car.nitro < 0.15) return;
  for (const pad of race.pads) {
    const along = ((car.progress - pad.at) % TRACK_LENGTH + TRACK_LENGTH) % TRACK_LENGTH;
    if (along < 26) {
      car.nitroBurn = PHYSICS.nitroTime;
      car.nitro = Math.min(1, car.nitro + 0.25);
      car.nitroCooldown = 2;
      pad.lit = false;
      setTimeout(() => {
        pad.lit = true;
      }, 4000);
      if (car.driver.player) {
        race.messages.push({ text: 'NITRO!', life: 1.1 });
      }
      break;
    }
  }
}

function addSkids(race, car, prevX, prevY) {
  if (!car.drifting && !(car.offTrack && Math.abs(car.speed) > 240)) return;
  const back = 16;
  const bx = car.x - Math.cos(car.angle) * back;
  const by = car.y - Math.sin(car.angle) * back;
  const px = -Math.sin(car.angle);
  const py = Math.cos(car.angle);
  for (const side of [-9, 9]) {
    race.skids.push({
      x1: prevX - Math.cos(car.angle) * back + px * side,
      y1: prevY - Math.sin(car.angle) * back + py * side,
      x2: bx + px * side,
      y2: by + py * side,
      life: 5,
    });
  }
  if (race.skids.length > 900) race.skids.splice(0, race.skids.length - 900);
}

function addPuffs(race, car, dt) {
  if (Math.abs(car.speed) < 120) return;
  const back = 18;
  const bx = car.x - Math.cos(car.angle) * back;
  const by = car.y - Math.sin(car.angle) * back;
  const colour = car.offTrack ? 'rgba(122, 90, 52, 0.5)' : 'rgba(220, 220, 220, 0.28)';
  race.puffs.push({
    x: bx + (Math.random() - 0.5) * 14,
    y: by + (Math.random() - 0.5) * 14,
    vx: -car.vx * 0.08 + (Math.random() - 0.5) * 30,
    vy: -car.vy * 0.08 + (Math.random() - 0.5) * 30,
    life: 0.7,
    maxLife: 0.7,
    size: 7 + Math.random() * 8,
    colour,
  });
  if (race.puffs.length > 260) race.puffs.splice(0, race.puffs.length - 260);
}

function decayParticles(race, dt) {
  for (const s of race.skids) s.life -= dt * 0.55;
  race.skids = race.skids.filter((s) => s.life > 0);
  for (const p of race.puffs) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  race.puffs = race.puffs.filter((p) => p.life > 0);
  for (const s of race.sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  race.sparks = race.sparks.filter((s) => s.life > 0);
  for (const m of race.messages) m.life -= dt;
  race.messages = race.messages.filter((m) => m.life > 0);
  if (race.lapFlash > 0) race.lapFlash -= dt;
}

function standings(race) {
  const ordered = race.cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ordered.forEach((car, i) => {
    car.position = i + 1;
  });
  return ordered;
}

export function updateRace(race, input, dt) {
  if (race.paused) return;
  decayParticles(race, dt);

  if (race.state === STATES.COUNTDOWN) {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown !== race.countdownShown) {
      race.countdownShown = shown;
      if (shown <= 0) {
        race.state = STATES.RACING;
        race.time = 0;
        race.cars.forEach((c) => {
          c.lapStart = 0;
        });
      }
    }
    return;
  }
  if (race.state !== STATES.RACING) return;

  race.time += dt;
  const player = race.player;

  for (const car of race.cars) {
    const prevLap = car.lap;
    const prevX = car.x;
    const prevY = car.y;
    if (car.finished) {
      // A finished car coasts to the pits: gentle throttle, no steering fight.
      stepCar(car, { throttle: 0.25, brake: 0, steer: 0, handbrake: false }, dt);
    } else if (car.driver.player) {
      stepCar(car, input, dt);
    } else {
      stepCar(car, aiInput(car, race.time, player.progress), dt);
    }
    addSkids(race, car, prevX, prevY);
    addPuffs(race, car, dt);
    padHit(race, car);
    checkLaps(race, car, prevLap);
  }
  separateCars(race.cars);
  standings(race);

  if (player.finished && race.cars.every((c) => c.finished || c.progress > TRACK_LENGTH * WORLD.laps)) {
    finishRace(race);
  } else if (player.finished && race.time - player.finishTime > 25) {
    // Stragglers get their times stamped so the results table is complete.
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = race.time;
      }
    }
    finishRace(race);
  }
}

export function raceStandings(race) {
  return race.cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
