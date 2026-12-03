// Screenshot presets: ?shot=start|play|end drops the game straight into a
// composed, deterministic frame — the title grid, a mid-race fight on lap
// two, or the results table — so the screenshots are real renders of the
// game's own code, taken the same way every time.

import { STATES } from './race.js';
import { pointAt, TRACK_LENGTH } from './track.js';
import { WORLD } from './config.js';

export function applyShot(race, shot) {
  if (shot === 'start') {
    race.state = STATES.TITLE;
    return true;
  }
  if (shot === 'play') {
    // Lap two, mid-pack fight: the player has just dived inside two rivals
    // at the hairpin, one of them drifting, skid marks on the asphalt.
    race.state = STATES.RACING;
    race.time = 74.532;
    const spots = [0.525, 0.532, 0.518, 0.541, 0.509, 0.548];
    race.cars.forEach((car, i) => {
      const at = (1 + spots[i]) * TRACK_LENGTH;
      const p = pointAt(at);
      const side = i % 2 === 0 ? -18 : 20;
      car.x = p.x + -Math.sin(p.angle) * side;
      car.y = p.y + Math.cos(p.angle) * side;
      car.angle = p.angle + (i === 0 ? -0.22 : (i % 3) * 0.06 - 0.06);
      car.speed = 380 + i * 12;
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.progress = at;
      car.lap = 2;
      car.lapStart = 31.4;
      car.bestLap = 43.118;
      car.position = i + 1;
      car.nitro = 0.45 + i * 0.08;
      car.drifting = i === 2;
      car.lastSample = spots[i] * TRACK_LENGTH;
    });
    race.player.lap = 2;
    race.player.speed = 430;
    race.player.drifting = true;
    race.player.nitro = 0.62;
    race.player.bestLap = 43.118;
    // Positions from progress, so the standings panel agrees with the road.
    race.cars
      .slice()
      .sort((a, b) => b.progress - a.progress)
      .forEach((car, i) => {
        car.position = i + 1;
      });
    // A few skid marks through the corner, as if the drift just happened.
    for (let k = 0; k < 14; k++) {
      const p = pointAt(0.53 * TRACK_LENGTH - k * 14);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      race.skids.push({
        x1: p.x + nx * 8, y1: p.y + ny * 8,
        x2: p.x + nx * 8 + Math.cos(p.angle) * 12, y2: p.y + ny * 8 + Math.sin(p.angle) * 12,
        life: 4,
      });
      race.skids.push({
        x1: p.x - nx * 8, y1: p.y - ny * 8,
        x2: p.x - nx * 8 + Math.cos(p.angle) * 12, y2: p.y - ny * 8 + Math.sin(p.angle) * 12,
        life: 4,
      });
    }
    return true;
  }
  if (shot === 'end') {
    race.state = STATES.FINISHED;
    race.time = 138.441;
    // Times by car index: the player (cars[0]) takes 3rd, a real mid-pack
    // result, and the table sorts by time so position and time agree.
    const times = [138.441, 132.205, 134.871, 141.902, 145.377, 149.05];
    const bests = [43.118, 42.318, 42.904, 43.955, 44.201, 45.083];
    race.cars.forEach((car, i) => {
      car.finished = true;
      car.finishTime = times[i];
      car.bestLap = bests[i];
      car.lap = WORLD.laps + 1;
      car.progress = (WORLD.laps + i * 0.001) * TRACK_LENGTH;
    });
    const ordered = race.cars.slice().sort((a, b) => a.finishTime - b.finishTime);
    race.results = ordered.map((car, i) => ({
      position: i + 1,
      name: car.driver.name,
      tag: car.driver.tag,
      colour: car.driver.colour,
      time: car.finishTime,
      bestLap: car.bestLap,
      player: !!car.driver.player,
    }));
    race.results.forEach((r) => {
      const car = race.cars.find((c) => c.driver.name === r.name);
      if (car) car.position = r.position;
    });
    return true;
  }
  return false;
}
