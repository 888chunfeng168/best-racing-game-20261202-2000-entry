// Sound, synthesized live with WebAudio: an engine hum that follows speed,
// a countdown beep, a lap chime and a skid wash. No audio files, no
// network, and nothing starts until the player first presses a key.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let skidSrc = null;
let skidGain = null;
let muted = false;

function ensure() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    // Skid: looped filtered noise, gain driven by drifting.
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buf;
    skidSrc.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400;
    band.Q.value = 0.8;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(band);
    band.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio() {
  if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
  if (engineGain) engineGain.gain.value = 0;
  if (skidGain) skidGain.gain.value = 0;
}

export function isMuted() {
  return muted;
}

// Called every frame while racing: engine pitch follows speed, the skid
// wash follows drifting.
export function updateAudio(speed, drifting, racing) {
  if (!ctx || muted || !racing) {
    if (engineGain) engineGain.gain.value = 0;
    if (skidGain) skidGain.gain.value = 0;
    return;
  }
  const s = Math.abs(speed);
  engineOsc.frequency.value = 55 + (s / 560) * 190;
  engineGain.gain.value = 0.045 + (s / 560) * 0.035;
  skidGain.gain.value = drifting ? 0.05 : 0;
}

export function beep(freq, dur, type = 'sine', vol = 0.12) {
  if (!ensure() || muted) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

export function countdownBeep(n) {
  beep(n <= 0 ? 880 : 440, n <= 0 ? 0.5 : 0.18, 'square', 0.08);
}

export function lapChime() {
  beep(660, 0.14);
  setTimeout(() => beep(880, 0.2), 140);
}
