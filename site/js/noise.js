// Noise from one ship: ship loudness, weather along the path, solver, hearing. No DOM access.
// Keys in brackets refer to REFERENCES.md.
import { solve } from './pe.js';
import { GRID, TEMP_HEIGHTS, WIND_HEIGHTS, profileAt } from './weather.js';

/**
 * One-third octave bands.
 * power: sound power of the average ship in dB. Mean of Figure 29 [genell2024] plus 53 dB, which assumes
 *   250 m distance and full reflection from the water (20 log10(250) + 11 - 6).
 * quiet, loud: the quietest and loudest of the 288 passages in the same figure, relative to the mean.
 * hearing: average hearing threshold in dB [iso226]. People differ by about 5 dB (one standard deviation) [moller2004].
 * house, air: insulation of a Danish house in dB and air absorption in dB per km at 10 °C and 80 % humidity [bek995].
 * ztop: height of the calculation in metres. In light wind, low-pitched sound travels high up: 450 m gave errors of 4 dB at 31.5 Hz.
 */
export const BANDS = [
  { hz: 31.5, power: 126.0, quiet: -27, loud: 17, hearing: 59.5, house: 10.8, air: 0.03, ztop: 1200 },
  { hz: 63, power: 129.4, quiet: -26, loud: 13, hearing: 37.5, house: 16.6, air: 0.11, ztop: 900 },
  { hz: 125, power: 116.4, quiet: -20, loud: 11, hearing: 22.1, house: 20.2, air: 0.38, ztop: 600 },
];
export const SHIP_HEIGHT = 40; // metres, funnel [genell2025]
export const EAR_HEIGHT = 2;
export const RANGE = 80; // km
export const BIN = 0.5; // km
export const DIRECTIONS = 48;
const BINS = RANGE / BIN;
const SEGMENT = 10; // km between weather samples along a path
const SPEED = { ppw: 5, stepLam: 2 }; // about 0.3 dB rms from a much finer grid after band smoothing

// Upwind, turbulence scatters sound into the shadow that the solver leaves almost silent. Measured levels at
// 230 m, 250 Hz and 2 m height were about 25 dB below those over a hard surface without refraction
// [mcbride1992, Figure 7]. Using that at lower frequencies and tens of kilometres is an assumption.
const SHADOW = 25;

const RAD = Math.PI / 180;
const KM_PER_DEG = 111.2;

/** Distance in km and compass bearing from one position to another. Good to about 0.1 % within 100 km. */
export function offset(from, to) {
  const n = (to.lat - from.lat) * KM_PER_DEG;
  const e = (to.lon - from.lon) * KM_PER_DEG * Math.cos(((from.lat + to.lat) / 2) * RAD);
  return { km: Math.hypot(n, e), bearing: (Math.atan2(e, n) / RAD + 360) % 360 };
}

export function destination(from, bearing, km) {
  const lat = from.lat + (km * Math.cos(bearing * RAD)) / KM_PER_DEG;
  const lon = from.lon + (km * Math.sin(bearing * RAD)) / (KM_PER_DEG * Math.cos(((from.lat + lat) / 2) * RAD));
  return { lat, lon };
}

const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);

/** Temperature and wind along the path, every 10 km. Outside the weather grid the nearest edge is used. */
export function pathWeather(wx, hour, from, bearing, reverse = false) {
  const g = wx.grid ?? GRID;
  const s = Math.sin(bearing * RAD), c = Math.cos(bearing * RAD), sign = reverse ? -1 : 1;
  return Array.from({ length: RANGE / SEGMENT }, (_, i) => {
    const p = destination(from, bearing, (i + 0.5) * SEGMENT);
    const w = profileAt(wx, hour,
      clamp(p.lat, g.lat0, g.lat0 + (g.nlat - 1) * g.dlat), clamp(p.lon, g.lon0, g.lon0 + (g.nlon - 1) * g.dlon));
    return {
      to: (i + 1) * SEGMENT * 1000,
      temp: w.temp.map((t) => t.value),
      along: w.wind.map((v) => sign * (v.u * s + v.v * c)),
    };
  });
}

function interpolate(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  let k = 1;
  while (k < xs.length - 1 && xs[k] < x) k++;
  return x >= xs[k] ? ys[k] : ys[k - 1] + ((ys[k] - ys[k - 1]) * (x - xs[k - 1])) / (xs[k] - xs[k - 1]);
}

const Z0 = 2e-4; // roughness length of open sea in metres
const LOG_HEIGHTS = WIND_HEIGHTS.map(Math.log);

/** Effective sound speed by height: sound speed from temperature plus the wind along the path. */
export function soundSpeed({ temp, along }) {
  const top = TEMP_HEIGHTS.at(-1);
  return (z) => {
    const t = interpolate(TEMP_HEIGHTS, temp, z) - 0.0065 * Math.max(0, z - top);
    const w = z <= Z0 ? 0
      : z < WIND_HEIGHTS[0] ? (along[0] * Math.log(z / Z0)) / Math.log(WIND_HEIGHTS[0] / Z0)
        : interpolate(LOG_HEIGHTS, along, Math.log(z));
    return 331.3 * Math.sqrt(1 + t / 273.15) + w;
  };
}

/** Level over a hard surface in still air at grazing incidence, relative to free field at 1 m. */
const hardSurface = (km) => 20 * Math.log10(2 / (km * 1000));

/** Average over about ±11 % in distance. This stands in for averaging over a one-third octave band. */
function smooth(level) {
  const energy = [0];
  level.forEach((x, b) => energy.push(energy[b] + 10 ** (x / 10)));
  return level.map((_, b) => {
    const lo = Math.floor((b + 0.5) * 0.89), hi = Math.min(level.length, Math.floor((b + 0.5) * 1.11) + 1);
    return 10 * Math.log10((energy[hi] - energy[lo]) / (hi - lo));
  });
}

/**
 * Level minus sound power, by band and distance, along one direction.
 * With `heard`, the path starts at the listener and the weather must be reversed: sound takes the same
 * loss both ways if the wind is turned around, so one run gives the answer for a ship at any distance.
 */
export function transfer(path, heard, grid = SPEED) {
  const segments = path.map((p) => ({ to: p.to, c: soundSpeed(p) }));
  const [zs, zr] = heard ? [EAR_HEIGHT, SHIP_HEIGHT] : [SHIP_HEIGHT, EAR_HEIGHT];
  return BANDS.map(({ hz, air, ztop }) => smooth(solve(hz, segments, zs, zr, RANGE * 1000, BIN * 1000, { ztop, ...grid }))
    .map((x, b) => {
      const km = (b + 0.5) * BIN;
      return Math.max(x, hardSurface(km) - SHADOW) - 11 - air * km;
    }));
}

/** The paths to calculate for a map around `centre`. */
export function paths(wx, hour, centre, heard) {
  return Array.from({ length: DIRECTIONS }, (_, d) => pathWeather(wx, hour, centre, (d * 360) / DIRECTIONS, heard));
}

/** Level minus sound power at a distance and bearing from the centre of a finished table. */
export function lookup(table, band, km, bearing) {
  const a = (bearing / 360) * DIRECTIONS, a0 = Math.floor(a), fa = a - a0;
  const r = clamp(km / BIN - 0.5, 0, BINS - 1), r0 = Math.min(Math.floor(r), BINS - 2), fr = r - r0;
  const one = table[a0 % DIRECTIONS][band], two = table[(a0 + 1) % DIRECTIONS][band];
  return (one[r0] * (1 - fr) + one[r0 + 1] * fr) * (1 - fa) + (two[r0] * (1 - fr) + two[r0 + 1] * fr) * fa;
}

/** True where the turbulence assumption, not the solver, sets the level. */
export const isShadow = (table, band, km, bearing) =>
  lookup(table, band, km, bearing) + 11 + BANDS[band].air * km < hardSurface(km) - SHADOW + 1;

/** Predicted levels in dB for each band. `margin` is the average ship minus the hearing threshold. */
export function levels(table, km, bearing, indoors) {
  return BANDS.map((b, i) => {
    const level = b.power + lookup(table, i, km, bearing) - (indoors ? b.house : 0);
    return { hz: b.hz, level, low: level + b.quiet, high: level + b.loud, hearing: b.hearing, margin: level - b.hearing };
  });
}

/** Margin of the band that stands out most. */
export function margin(table, km, bearing, indoors) {
  let m = -Infinity;
  for (let i = 0; i < BANDS.length; i++) {
    const b = BANDS[i];
    m = Math.max(m, b.power + lookup(table, i, km, bearing) - (indoors ? b.house : 0) - b.hearing);
  }
  return m;
}
