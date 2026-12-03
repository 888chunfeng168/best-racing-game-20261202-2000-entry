// Ember Ridge Grand Prix — boot and game loop. Canvas sized to the window,
// a fixed-step update, and the renderer's camera following the player.

import { CANVAS } from './config.js';
import { newRace, updateRace, startCountdown, backToTitle, STATES } from './race.js';
import { render } from './render.js';
import { bindInput, readDrivingInput } from './input.js';
import { applyShot } from './shots.js';
import { unlockAudio, updateAudio, setMuted, isMuted, countdownBeep, lapChime } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(CANVAS.width * dpr);
  canvas.height = Math.round(CANVAS.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '20261202');

const race = newRace(seed);
// A debug hook for play-testing only: ?debug=1 exposes the race on the
// window so a test script can read speeds and positions.
if (params.get('debug') === '1') {
  window.__race = race;
  window.__drivingInput = readDrivingInput;
}
let shotMode = false;
if (shot) shotMode = applyShot(race, shot);

const BUTTONS = {
  title: [{ x: 510, y: 660, w: 260, h: 62, action: 'start' }],
  finished: [{ x: 510, y: 640, w: 260, h: 62, action: 'again' }],
};

let lastCountShown = race.countdownShown;
let lastLap = race.player.lap;

function clickAt(x, y) {
  unlockAudio();
  const list = race.state === STATES.TITLE ? BUTTONS.title : race.state === STATES.FINISHED ? BUTTONS.finished : [];
  for (const b of list) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.action === 'start') startCountdown(race);
      if (b.action === 'again') {
        backToTitle(race);
        startCountdown(race);
      }
      return;
    }
  }
}

function keyPressed(key) {
  unlockAudio();
  if (key === 'm') {
    setMuted(!isMuted());
    return;
  }
  if (key === 'p' && race.state === STATES.RACING) {
    race.paused = !race.paused;
    return;
  }
  if (key === 'r' && (race.state === STATES.FINISHED || race.state === STATES.RACING)) {
    backToTitle(race);
    startCountdown(race);
    return;
  }
  if (key === 'enter') {
    if (race.state === STATES.TITLE) startCountdown(race);
    else if (race.state === STATES.FINISHED) {
      backToTitle(race);
      startCountdown(race);
    }
  }
}

bindInput(canvas, { onKey: keyPressed, onClick: clickAt });

let last = performance.now();
let announced = '';

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!shotMode) {
    updateRace(race, readDrivingInput(), dt);
    if (race.state === STATES.COUNTDOWN && race.countdownShown !== lastCountShown) {
      lastCountShown = race.countdownShown;
      countdownBeep(race.countdownShown);
    }
    if (race.player.lap !== lastLap) {
      lastLap = race.player.lap;
      if (race.state === STATES.RACING) lapChime();
    }
  }

  updateAudio(race.player.speed, race.player.drifting, race.state === STATES.RACING && !race.paused);
  render(ctx, race);

  // Screen-reader status line, updated only when it changes.
  const text =
    race.state === STATES.TITLE
      ? 'Ember Ridge Grand Prix. Press Enter to start the race.'
      : race.state === STATES.COUNTDOWN
        ? `Starting in ${Math.max(0, race.countdownShown)}`
        : race.state === STATES.FINISHED
          ? `Race over. You finished ${race.results ? race.results.find((r) => r.player).position : ''} of 6.`
          : `Lap ${race.player.lap} of 3, position ${race.player.position} of 6, ${Math.round(Math.abs(race.player.speed) * 0.62)} kilometres per hour.`;
  if (text !== announced) {
    announced = text;
    status.textContent = text;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
