// Every pixel: the ridge, the track, the cars, the HUD and the menus.
// The camera stays north-up and follows the player, so the track's shape
// — the thing a screenshot has to show — is always readable.

import { WORLD, PALETTE, NITRO_PADS, CANVAS } from './config.js';
import { trackPoints, pointAt, TRACK_LENGTH } from './track.js';
import { STATES, formatTime } from './race.js';
import { mulberry32 } from './random.js';

const TAU = Math.PI * 2;

// Dressing placed once, from a fixed seed, so every run draws the same ridge.
const dressing = buildDressing();

function buildDressing() {
  const rng = mulberry32(20261202);
  const trees = [];
  const rocks = [];
  const flowers = [];
  const pts = trackPoints();
  for (let i = 0; i < 260; i++) {
    const t = rng() * TRACK_LENGTH;
    const p = pointAt(t);
    const side = rng() > 0.5 ? 1 : -1;
    const dist = 95 + rng() * 320;
    const x = p.x + -Math.sin(p.angle) * side * dist;
    const y = p.y + Math.cos(p.angle) * side * dist;
    if (x < 40 || x > WORLD.width - 40 || y < 40 || y > WORLD.height - 40) continue;
    const roll = rng();
    if (roll < 0.62) trees.push({ x, y, r: 13 + rng() * 12, hue: rng() });
    else if (roll < 0.8) rocks.push({ x, y, r: 7 + rng() * 9 });
    else flowers.push({ x, y, c: ['#e86a9c', '#f2d54b', '#ffffff'][Math.floor(rng() * 3)] });
  }
  // A few grandstands and a gantry near the start line.
  const stands = [];
  for (const side of [-1, 1]) {
    stands.push({ at: -60, side, w: 150, h: 34 });
    stands.push({ at: 260, side, w: 110, h: 30 });
  }
  return { trees, rocks, flowers, stands };
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function cameraFor(race, viewW, viewH) {
  const p = race.player;
  // On the title screen, pull back and sit the grid low in the frame so the
  // cover shows the start straight and the ridge, not just the cars.
  if (race.state === STATES.TITLE) {
    const zoom = 0.42;
    return {
      x: p.x - viewW / 2 / zoom,
      y: p.y - (viewH * 0.68) / zoom,
      zoom,
      shake: 0,
    };
  }
  const speedFactor = Math.min(1, Math.abs(p.speed) / 560);
  const zoom = 0.62 - speedFactor * 0.1;
  return {
    x: p.x - viewW / 2 / zoom,
    y: p.y - viewH / 2 / zoom,
    zoom,
    shake: 0,
  };
}

function drawTrack(ctx, cam) {
  const pts = trackPoints();
  const w = WORLD.trackWidth;
  // Grass: two-tone checker mow stripes, drawn in world space.
  ctx.save();
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(cam.x - 60, cam.y - 60, 1280 / cam.zoom + 120, 900 / cam.zoom + 120);
  ctx.fillStyle = PALETTE.grassB;
  const stripe = 260;
  const x0 = Math.floor((cam.x - 60) / stripe) * stripe;
  const y0 = Math.floor((cam.y - 60) / stripe) * stripe;
  for (let x = x0; x < cam.x + 1280 / cam.zoom + 120; x += stripe) {
    for (let y = y0; y < cam.y + 900 / cam.zoom + 120; y += stripe) {
      if (((x / stripe + y / stripe) | 0) % 2 === 0) ctx.fillRect(x, y, stripe, stripe);
    }
  }
  ctx.restore();

  // Dirt runoff ring just outside the asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = PALETTE.dirt;
  ctx.lineWidth = w + 26;
  ctx.stroke();

  // Asphalt.
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = w - 14;
  ctx.stroke();

  // Centre dashes.
  ctx.setLineDash([34, 44]);
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(245, 240, 220, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);

  drawKerb(ctx, pts, w);
  drawStartLine(ctx);
  drawNitroPads(ctx);
  drawStands(ctx);
}

function drawKerb(ctx, pts, w) {
  // Red/white kerbs on the outside of the three tightest corners: the
  // hairpin, the S-bend and the last kink. Kerb segments alternate every 26
  // units of track.
  const kerbZones = [
    { from: 0.48, to: 0.58, side: 1 },
    { from: 0.64, to: 0.72, side: -1 },
    { from: 0.88, to: 0.93, side: 1 },
  ];
  for (const zone of kerbZones) {
    const from = zone.from * TRACK_LENGTH;
    const to = zone.to * TRACK_LENGTH;
    for (let d = from; d < to; d += 26) {
      const p = pointAt(d);
      const side = zone.side;
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const cx = p.x + nx * side * (w / 2 - 4);
      const cy = p.y + ny * side * (w / 2 - 4);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      ctx.fillStyle = Math.floor(d / 26) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.fillRect(-13, -8, 26, 16);
      ctx.restore();
    }
  }
}

function drawStartLine(ctx) {
  const p = pointAt(0);
  const w = WORLD.trackWidth;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cell = w / 8;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f0dc';
      ctx.fillRect(-8 + r * 8, -w / 2 + c * cell, 8, cell);
    }
  }
  ctx.restore();
}

function drawNitroPads(ctx) {
  // Pads are drawn from the track fractions in config, matching the race
  // module's own pad list.
  const now = performance.now() / 1000;
  for (const f of NITRO_PADS) {
    const p = pointAt(f * TRACK_LENGTH);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const glow = 0.55 + 0.35 * Math.sin(now * 4 + f * 20);
    ctx.fillStyle = `rgba(0, 229, 255, ${glow * 0.25})`;
    ctx.fillRect(-26, -WORLD.trackWidth / 2 + 8, 52, WORLD.trackWidth - 16);
    ctx.fillStyle = '#00e5ff';
    for (const off of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.moveTo(-14 + off * 0.4, off - 10);
      ctx.lineTo(10, off);
      ctx.lineTo(-14 + off * 0.4, off + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStands(ctx) {
  for (const s of dressing.stands) {
    const p = pointAt(s.at);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const cx = p.x + nx * s.side * (WORLD.trackWidth / 2 + 62);
    const cy = p.y + ny * s.side * (WORLD.trackWidth / 2 + 62);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.angle + (s.side > 0 ? 0 : Math.PI));
    ctx.fillStyle = '#5a5148';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.fillStyle = '#8a7f72';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, 10);
    // Crowd dots.
    const rng = mulberry32(7 + s.at);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ['#e8392e', '#2e7de8', '#f2b705', '#f5f0dc', '#18b57a'][Math.floor(rng() * 5)];
      ctx.fillRect(-s.w / 2 + 6 + rng() * (s.w - 12), -s.h / 2 + 12 + rng() * (s.h - 16), 4, 4);
    }
    ctx.restore();
  }
}

function drawDressing(ctx) {
  for (const r of dressing.rocks) {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#6f6f76';
    ctx.beginPath();
    ctx.arc(r.x - r.r * 0.25, r.y - r.r * 0.25, r.r * 0.55, 0, TAU);
    ctx.fill();
  }
  for (const f of dressing.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, TAU);
    ctx.fill();
  }
  for (const t of dressing.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(t.x + 6, t.y + 8, t.r, t.r * 0.7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = t.hue > 0.5 ? '#2f6b2a' : '#3a7d33';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = t.hue > 0.5 ? '#3a7d33' : '#4d8a3f';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.6, 0, TAU);
    ctx.fill();
  }
}

function drawSkids(ctx, race) {
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.5)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of race.skids) {
    ctx.globalAlpha = Math.min(1, s.life / 2);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPuffs(ctx, race) {
  for (const p of race.puffs) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.maxLife), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 13, 0, 0, TAU);
  ctx.fill();
  // Body: a long nose, a cabin, a rear wing — a silhouette that reads as a
  // single-seater at a glance.
  ctx.fillStyle = car.driver.dark;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(14, -9);
  ctx.lineTo(-16, -11);
  ctx.lineTo(-22, -7);
  ctx.lineTo(-22, 7);
  ctx.lineTo(-16, 11);
  ctx.lineTo(14, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = car.driver.colour;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(12, -7);
  ctx.lineTo(-14, -9);
  ctx.lineTo(-19, -5);
  ctx.lineTo(-19, 5);
  ctx.lineTo(-14, 9);
  ctx.lineTo(12, 7);
  ctx.closePath();
  ctx.fill();
  // Nose stripe and cockpit.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(2, -2.5, 14, 5);
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 8, 6.5, 0, 0, TAU);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(-24, -12, 5, 24);
  // Wheels.
  ctx.fillStyle = '#14161a';
  for (const [wx, wy] of [[13, -11], [13, 11], [-13, -11], [-13, 11]]) {
    ctx.fillRect(wx - 5, wy - 3.5, 10, 7);
  }
  // Nitro flame.
  if (car.nitroBurn > 0) {
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(-24, -6);
    ctx.lineTo(-24 - 14 - Math.random() * 10, 0);
    ctx.lineTo(-24, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-24, -3);
    ctx.lineTo(-24 - 10 - Math.random() * 6, 0);
    ctx.lineTo(-24, 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Name tag and position above the car, only when zoomed out enough to read.
  ctx.save();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 12, 16, 0.65)';
  const tw = ctx.measureText(car.driver.tag).width + 12;
  ctx.fillRect(car.x - tw / 2, car.y - 42, tw, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(car.driver.tag, car.x, car.y - 28);
  if (isPlayer) {
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 48);
    ctx.lineTo(car.x - 7, car.y - 58);
    ctx.lineTo(car.x + 7, car.y - 58);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, race) {
  const p = race.player;
  const W = CANVAS.width;
  const H = CANVAS.height;
  ctx.save();
  // Top bar: lap, position, time.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, 16, 14, 300, 86, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, WORLD.laps)}/${WORLD.laps}`, 32, 50);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(ordinal(p.position), 200, 50);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(race.time)}`, 32, 78);
  ctx.fillText(`BEST ${formatTime(p.bestLap)}`, 170, 78);

  // Speed, bottom right: big number, km/h, and a nitro bar.
  const kmh = Math.round(Math.abs(p.speed) * 0.62);
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, W - 236, H - 108, 220, 92, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, W - 96, H - 48);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('km/h', W - 34, H - 48);
  // Nitro bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W - 220, H - 34, 188, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.nitroBurn > 0 ? '#00e5ff' : '#ffb400';
  roundRect(ctx, W - 220, H - 34, 188 * p.nitro, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#9fb2c8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO', W - 220, H - 40);

  // Minimap, bottom left.
  drawMinimap(ctx, race, 16, H - 168, 190, 150);

  // Standings, top right: gap to the leader, so every number is a real
  // gap and the leader's row reads LEADER.
  const order = race.cars.slice().sort((a, b) => a.position - b.position);
  const leader = order[0];
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, W - 236, 14, 220, 26 + order.length * 24, 12);
  ctx.fill();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  order.forEach((car, i) => {
    const y = 36 + i * 24;
    ctx.fillStyle = car.driver.colour;
    ctx.fillRect(W - 222, y - 11, 12, 12);
    ctx.fillStyle = car.driver.player ? '#ffffff' : '#cfd6de';
    ctx.fillText(`${i + 1}. ${car.driver.tag}`, W - 204, y);
    const gap = car === leader ? 'LEADER' : car.finished ? formatTime(car.finishTime) : `+${((leader.progress - car.progress) / 400).toFixed(1)}s`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb2c8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(gap, W - 30, y);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
  });

  // Floating notices.
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  race.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = '#00e5ff';
    ctx.fillText(m.text, W / 2, 170 + i * 32);
  });
  ctx.globalAlpha = 1;

  // Lap banner.
  if (race.lapFlash > 0) {
    ctx.globalAlpha = Math.min(1, race.lapFlash);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(race.flashText, W / 2, H / 2 - 120);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawMinimap(ctx, race, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  const pts = trackPoints();
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x + p[0] * sx;
    const py = y + p[1] * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.driver.colour;
    ctx.beginPath();
    ctx.arc(x + car.x * sx, y + car.y * sy, car.driver.player ? 5 : 3.5, 0, TAU);
    ctx.fill();
    if (car.driver.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCountdown(ctx, race) {
  const W = CANVAS.width;
  const H = CANVAS.height;
  const n = race.countdownShown;
  ctx.save();
  ctx.textAlign = 'center';
  if (n > 0 && n <= 3) {
    // Three lights, lighting up one by one.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < 3 - n + 1 ? '#e8392e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(W / 2 - 70 + i * 70, H / 2 - 150, 26, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText(`${n}`, W / 2, H / 2 + 40);
  } else {
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillStyle = '#37d67a';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText('GO!', W / 2, H / 2 + 40);
  }
  ctx.shadowBlur = 0;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f5f0dc';
  ctx.fillText('Hold W / ↑ to launch — Space drifts, nitro pads glow blue', W / 2, H / 2 + 100);
  ctx.restore();
}

function drawTitle(ctx, race) {
  const W = CANVAS.width;
  const H = CANVAS.height;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb400';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('EMBER RIDGE', W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 26;
  ctx.fillText('GRAND PRIX', W / 2, 280);
  ctx.shadowBlur = 0;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#f5f0dc';
  ctx.fillText('Six cars. Three laps. One ridge. Brake late, drift the hairpin,', W / 2, 330);
  ctx.fillText('and ride the blue nitro pads to the flag.', W / 2, 362);
  // Grid listing, back of the grid first: the player starts last, so the
  // list reads the way the grid lines up.
  const gridOrder = race.cars.slice().reverse();
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#9fb2c8';
  ctx.fillText('THE GRID', W / 2, 430);
  gridOrder.forEach((car, i) => {
    const y = 462 + i * 30;
    ctx.fillStyle = car.driver.colour;
    ctx.fillRect(W / 2 - 150, y - 13, 16, 16);
    ctx.fillStyle = car.driver.player ? '#ffffff' : '#dfe5ec';
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${car.driver.name}`, W / 2 - 126, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb2c8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(car.driver.player ? 'YOU' : `skill ${(car.driver.skill * 100).toFixed(1)}`, W / 2 + 150, y);
    ctx.textAlign = 'center';
  });
  // Start button.
  ctx.fillStyle = '#e8392e';
  roundRect(ctx, W / 2 - 130, 660, 260, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('START RACE', W / 2, 700);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText('W / ↑ accelerate · S / ↓ brake · ← → steer · Space drift · P pause · M mute', W / 2, 762);
  ctx.fillText('Click START RACE or press Enter', W / 2, 790);
  ctx.restore();
}

function drawFinished(ctx, race) {
  const W = CANVAS.width;
  const H = CANVAS.height;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 18, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const me = race.results.find((r) => r.player);
  ctx.fillStyle = me && me.position === 1 ? '#ffb400' : '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(me && me.position === 1 ? 'YOU WIN THE RIDGE!' : `YOU FINISHED ${ordinal(me ? me.position : 6)}`, W / 2, 150);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f5f0dc';
  ctx.fillText(`Race time ${formatTime(me ? me.time : 0)}  ·  Best lap ${formatTime(me ? me.bestLap : 0)}`, W / 2, 190);
  // Results table.
  const tw = 560;
  const x0 = W / 2 - tw / 2;
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x0, 230, tw, 60 + race.results.length * 34, 12);
  ctx.fill();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fb2c8';
  ctx.textAlign = 'left';
  ctx.fillText('POS', x0 + 20, 262);
  ctx.fillText('DRIVER', x0 + 80, 262);
  ctx.textAlign = 'right';
  ctx.fillText('TIME', x0 + tw - 130, 262);
  ctx.fillText('BEST LAP', x0 + tw - 20, 262);
  race.results.forEach((r, i) => {
    const y = 292 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = r.colour;
    ctx.fillRect(x0 + 20, y - 12, 14, 14);
    ctx.fillStyle = r.player ? '#ffffff' : '#dfe5ec';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`${r.position}`, x0 + 44, y);
    ctx.fillText(r.player ? 'YOU' : r.name, x0 + 80, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb2c8';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(r.time ? formatTime(r.time) : 'DNF', x0 + tw - 130, y);
    ctx.fillText(formatTime(r.bestLap), x0 + tw - 20, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8392e';
  roundRect(ctx, W / 2 - 130, 640, 260, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('RACE AGAIN', W / 2, 680);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText('Press R or click RACE AGAIN', W / 2, 742);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS.width / 2, CANVAS.height / 2 - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText('Press P to resume', CANVAS.width / 2, CANVAS.height / 2 + 40);
  ctx.restore();
}

export function render(ctx, race) {
  const cam = cameraFor(race, CANVAS.width, CANVAS.height);
  ctx.save();
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, cam);
  drawDressing(ctx);
  drawSkids(ctx, race);
  // Cars furthest along draw last so the leader sits on top in a pack.
  const ordered = race.cars.slice().sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car, car.driver.player);
  drawPuffs(ctx, race);
  ctx.restore();

  if (race.state === STATES.TITLE) drawTitle(ctx, race);
  else if (race.state === STATES.COUNTDOWN) drawCountdown(ctx, race);
  else if (race.state === STATES.FINISHED) drawFinished(ctx, race);
  else drawHud(ctx, race);
  if (race.paused && race.state === STATES.RACING) drawPaused(ctx);
}
