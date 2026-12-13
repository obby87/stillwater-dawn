// The lake itself: where things are on the 1280x480 stage, the four fishing
// spots, and how the light changes from first dawn to dusk. Rendering reads
// this; the simulation only asks where a cast landed and what hour it is.

export const W = 1280;
export const H = 480;
export const HORIZON = 196;        // waterline of the far shore
export const DOCK = { x: 118, deckY: 348, anglerX: 196, rodTip: { x: 300, y: 252 } };

// Fishing spots, in stage coordinates. `depth` is how deep the water reads
// there; `hint` is what the angler's notebook says about the place.
export const SPOTS = [
  { id: 'reed', key: '1', name: 'Reed Beds', x: 452, y: 330, rx: 118, ry: 30, depth: 0.35,
    hint: 'Perch and pike hunt the stems at first light.' },
  { id: 'log', key: '2', name: 'Fallen Log', x: 690, y: 302, rx: 128, ry: 30, depth: 0.6,
    hint: 'Something heavy lives under the old oak.' },
  { id: 'deep', key: '3', name: 'Deep Hole', x: 942, y: 286, rx: 140, ry: 34, depth: 1,
    hint: 'Cold, dark water. Trout by day, eels at dusk.' },
  { id: 'lily', key: '4', name: 'Lily Shade', x: 1086, y: 368, rx: 128, ry: 34, depth: 0.45,
    hint: 'Carp cruise the pads; a koi is rumoured here.' },
];
export const spotById = (id) => SPOTS.find((s) => s.id === id);

// How well a landing point sits inside a spot: 1 at the heart, 0 outside.
export function spotQuality(spot, x, y) {
  const dx = (x - spot.x) / spot.rx;
  const dy = (y - spot.y) / spot.ry;
  const d = Math.sqrt(dx * dx + dy * dy);
  return Math.max(0, 1 - d);
}

// The day runs 05:30 -> 19:30. Phases drive both the palette and which
// fish are feeding (species.js `times`).
export const DAY_START = 5.5 * 60;
export const DAY_END = 19.5 * 60;

export function phaseAt(minutes) {
  const h = minutes / 60;
  if (h < 7.5) return 'dawn';
  if (h < 11) return 'morning';
  if (h < 15.5) return 'midday';
  if (h < 18.25) return 'golden';
  return 'dusk';
}
export const PHASE_NAMES = {
  dawn: 'First light', morning: 'Morning', midday: 'Midday',
  golden: 'Golden hour', dusk: 'Dusk',
};

export function clockText(minutes) {
  const m = Math.max(0, Math.floor(minutes));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// Sky/water palettes keyed by hour, lerped in render. Each stop:
// [hour, skyTop, skyLow, sun, waterTop, waterDeep, hill, mistAlpha]
export const PALETTE = [
  [5.5, '#2c3e63', '#e8906f', '#ffb37a', '#3d5a74', '#16283a', '#24344c', 0.5],
  [7.5, '#6fa8c8', '#f6cf9a', '#ffd9a0', '#4f7d96', '#1d3a4e', '#33506a', 0.28],
  [11, '#7db8dd', '#dcefe8', '#fff3cf', '#5d93a8', '#26506a', '#3d6474', 0.08],
  [15.5, '#74aed6', '#f2e3b8', '#ffedb8', '#578aa2', '#224c66', '#3a6076', 0.05],
  [18.25, '#5d6fa8', '#f49a5e', '#ffab5e', '#4c6a8c', '#1c344e', '#2e4266', 0.16],
  [19.5, '#26304f', '#b45f63', '#e88a6a', '#334c68', '#122238', '#1e2a44', 0.34],
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
export function mixHex(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function paletteAt(minutes) {
  const h = minutes / 60;
  let a = PALETTE[0], b = PALETTE[PALETTE.length - 1];
  for (let i = 0; i < PALETTE.length - 1; i++) {
    if (h >= PALETTE[i][0] && h <= PALETTE[i + 1][0]) { a = PALETTE[i]; b = PALETTE[i + 1]; break; }
  }
  const t = a === b ? 0 : (h - a[0]) / (b[0] - a[0]);
  return {
    skyTop: mixHex(a[1], b[1], t), skyLow: mixHex(a[2], b[2], t),
    sun: mixHex(a[3], b[3], t), waterTop: mixHex(a[4], b[4], t),
    waterDeep: mixHex(a[5], b[5], t), hill: mixHex(a[6], b[6], t),
    mist: a[7] + (b[7] - a[7]) * t,
    sunT: Math.max(0, Math.min(1, (minutes - DAY_START) / (DAY_END - DAY_START))),
  };
}
