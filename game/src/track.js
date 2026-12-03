// The ridge loop as a sampled spline: pointAt(distance) walks the track,
// nearest(x, y) snaps a car to its closest centreline sample, and the
// curvature ahead tells the AI (and the racing line) when to brake.

import { TRACK_POINTS, WORLD } from './config.js';

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const steps = Math.ceil(SAMPLES / n);
    for (let s = 0; s < steps; s++) raw.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  // Cumulative distance along the loop, then resample to even spacing so a
  // fixed index step always means the same metres.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const even = [];
  for (let i = 0; i < SAMPLES; i++) {
    const target = (i / SAMPLES) * total;
    let lo = 0;
    let hi = raw.length;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= target) lo = mid;
      else hi = mid;
    }
    const a = raw[lo];
    const b = raw[(lo + 1) % raw.length];
    const seg = cum[lo + 1] - cum[lo] || 1;
    const f = (target - cum[lo]) / seg;
    even.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points: even, length: total };
}

const { points, length } = buildSamples();
const step = length / SAMPLES;

export const TRACK_LENGTH = length;
export const TRACK_SAMPLES = SAMPLES;

function wrapIndex(i) {
  return ((i % SAMPLES) + SAMPLES) % SAMPLES;
}

function wrapDistance(d) {
  return ((d % length) + length) % length;
}

// Centreline point and heading at a distance along the track.
export function pointAt(distance) {
  const d = wrapDistance(distance);
  const fi = d / step;
  const i = Math.floor(fi) % SAMPLES;
  const f = fi - Math.floor(fi);
  const a = points[i];
  const b = points[(i + 1) % SAMPLES];
  const x = a[0] + (b[0] - a[0]) * f;
  const y = a[1] + (b[1] - a[1]) * f;
  const ahead = points[(i + 2) % SAMPLES];
  const behind = points[wrapIndex(i - 1)];
  const angle = Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
  return { x, y, angle };
}

// How sharply the track bends ahead of a distance: 0 on a straight, up to
// about 1 in the hairpin. The AI brakes in proportion to it.
export function curvatureAhead(distance, lookAhead) {
  const a0 = pointAt(distance).angle;
  const a1 = pointAt(distance + lookAhead).angle;
  let diff = a1 - a0;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

// Closest centreline sample to a point. A full scan is cheap (720 samples)
// and never gets stuck in a local minimum the way a windowed search can.
export function nearest(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD) {
      bestD = d2;
      best = i;
    }
  }
  const p = points[best];
  const nx = x - p[0];
  const ny = y - p[1];
  const angle = pointAt(best * step).angle;
  // Signed sideways offset: positive is left of the direction of travel.
  const side = -Math.sin(angle) * nx + Math.cos(angle) * ny;
  return {
    index: best,
    distance: best * step,
    lateral: side,
    offTrack: Math.abs(side) > WORLD.trackWidth / 2,
    depth: Math.abs(side) - WORLD.trackWidth / 2,
  };
}

export function trackPoints() {
  return points;
}
