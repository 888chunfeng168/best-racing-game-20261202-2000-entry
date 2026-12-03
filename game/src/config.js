// Ember Ridge Grand Prix — tuning, track shape, cars and palette.
// Everything the other modules need to agree on lives here, in one place.

export const WORLD = {
  width: 3600,
  height: 2600,
  trackWidth: 110,
  laps: 3,
  racers: 6,
};

export const PHYSICS = {
  topSpeed: 560, // world units per second at full throttle on asphalt
  accel: 420, // units per second squared
  brake: 760,
  reverseTop: 170,
  grip: 3.4, // how fast heading catches up with velocity (higher = less slide)
  driftGrip: 1.55, // grip while the handbrake is held
  offroadGrip: 2.1,
  offroadTop: 250, // top speed on grass
  steerRate: 2.55, // radians per second at low speed
  drag: 0.32, // quadratic drag, keeps top speed honest
  nitroBoost: 300, // extra top speed while nitro burns
  nitroTime: 1.6, // seconds of boost per pad
  nitroRefill: 0.35, // meter regained per second on asphalt
};

// The ridge loop: control points for the centreline spline. The list starts
// on the long bottom straight, so the start/finish line — the seam between
// the last and first points — sits on straight asphalt and the grid launches
// down it. The shape is a lopsided loop: a long back straight, a hairpin,
// an S-bend and a fast kink before the start straight, so every corner asks
// for a different speed.
export const TRACK_POINTS = [
  [1150, 2250], [1850, 2230], [2450, 2050], [2950, 1750], [3150, 1250],
  [2950, 800], [2450, 520], [1950, 560], [1650, 900], [1350, 780],
  [950, 480], [520, 620], [380, 1150], [430, 1650], [560, 2050],
];

// Nitro pads sit on the straights: distance along the track, 0..1 of a lap.
export const NITRO_PADS = [0.08, 0.34, 0.62, 0.86];

// The field: one player car and five rivals, each with its own silhouette,
// colour and temperament. Skill scales top speed a touch; wobble is how much
// an AI driver wanders off the racing line.
export const DRIVERS = [
  { name: 'YOU', tag: 'EMBER', colour: '#e8392e', dark: '#8f130c', skill: 1.0, wobble: 0.0, player: true },
  { name: 'Mara Voss', tag: 'VOSS', colour: '#2e7de8', dark: '#123f7d', skill: 0.985, wobble: 0.10 },
  { name: 'Kito Aran', tag: 'KITO', colour: '#f2b705', dark: '#8a6600', skill: 0.975, wobble: 0.14 },
  { name: 'Sable Ryn', tag: 'RYN', colour: '#8b46e8', dark: '#4a1d8f', skill: 0.965, wobble: 0.12 },
  { name: 'Juno Park', tag: 'JUNO', colour: '#18b57a', dark: '#0a5c3d', skill: 0.955, wobble: 0.18 },
  { name: 'Dex Halloran', tag: 'DEX', colour: '#e86a1c', dark: '#7d3405', skill: 0.945, wobble: 0.22 },
];

export const PALETTE = {
  grassA: '#4d8a3f',
  grassB: '#437a37',
  dirt: '#7a5a34',
  asphalt: '#3a3d44',
  asphaltEdge: '#2c2f35',
  kerbRed: '#d8352a',
  kerbWhite: '#f2ede2',
  line: '#f5f0dc',
  hudBg: 'rgba(12, 16, 22, 0.72)',
  hudText: '#f5f0dc',
  accent: '#ffb400',
};

export const CANVAS = { width: 1280, height: 900 };
