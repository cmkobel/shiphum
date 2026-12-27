// Noise from one ship: ship loudness, weather along the path, solver, hearing. No DOM access.
// Keys in brackets refer to REFERENCES.md.
import { groundImpedance, solve } from './pe.js';
import { GRID, TEMP_HEIGHTS, WIND_HEIGHTS, profileAt } from './weather.js';

/**
 * One-third octave bands.
 * power: sound power of the average ship in dB. Mean of Figure 29 [genell2024] plus 53 dB, which assumes
 *   250 m distance and full reflection from the water (20 log10(250) + 11 - 6).
 * quiet, loud: the quietest and loudest of the 288 passages in the same figure, relative to the mean.
 * spread: standard deviation between ships in dB. A normal distribution with this spread and the mean above has about
 *   the same quietest and loudest ship out of 288.
 * hearing: average hearing threshold in dB, Table I [watanabe1990]. People differ by 7.4, 5.3 and 4.2 dB (one standard
 *   deviation), Table 3 [kurakata2005]. Only shown as text, not used in the levels.
 * house, air: insulation of a Danish house in dB and air absorption in dB per km at 10 °C and 80 % humidity [bek995].
 * ztop: height of the calculation in metres. In light wind, low-pitched sound travels high up: 450 m gave errors of 4 dB at 31.5 Hz.
 */
export const BANDS = [
  { hz: 31.5, power: 126.0, quiet: -27, loud: 17, spread: 7.9, hearing: 60.3, house: 10.8, air: 0.03, ztop: 1200 },
  { hz: 63, power: 129.4, quiet: -26, loud: 13, spread: 6.8, hearing: 38.4, house: 16.6, air: 0.11, ztop: 900 },
  { hz: 125, power: 116.4, quiet: -20, loud: 11, spread: 5.4, hearing: 24.7, house: 20.2, air: 0.38, ztop: 600 },
];
export const SHIP_HEIGHT = 40; // metres, funnel [genell2025]
export const EAR_HEIGHT = 2;
export const RANGE = 80; // km
export const BIN = 0.5; // km
export const DIRECTIONS = 48;
const BINS = RANGE / BIN;
const SEGMENT = 10; // km between weather samples along a path
const SPEED = { ppw: 5, stepLam: 1.4 }; // within 1 dB rms of a much finer grid, usually far closer

// Upwind, turbulence scatters sound into the shadow that the solver leaves almost silent. Measured levels at
// 230 m, 250 Hz and 2 m height were about 25 dB below those over a hard surface without refraction
// [mcbride1992, Figure 7]. That is 19 dB below free field. At 1.4 km and 300 to 1200 Hz, measured levels were 15 dB (crosswind)
// to 25 dB (upwind) below free field and no longer changed with distance [gilbert1990, Figure 6]. Using this at lower
// frequencies and tens of kilometres is an assumption.
export const SHADOW = 25;

// Flow resistivity of land in cgs rayls. Soft: farmland [gilbert1989]. Hard: the value that fitted 80 Hz measurements
// across the Kalmar Strait, which the authors call unrealistic for the pasture there [bolin2009]. Those 80 Hz levels are in doubt, see README.md. The truth is unknown.
export const SOIL = { soft: 200, hard: 4e5 };
const ROUGHNESS = { sea: 2e-4, land: 0.05 }; // metres, sets how fast the wind grows with height near the ground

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

/** True on land. `land` holds the columns where land starts and stops for each row of a 1 km grid. */
export function isLand(land, lat, lon) {
  const g = land.grid, row = land.rows[Math.floor((lat - g.lat0) / g.dlat)], x = Math.floor((lon - g.lon0) / g.dlon);
  if (!row) return false;
  for (let i = 0; i < row.length; i += 2) if (x < row[i + 1]) return x >= row[i];
  return false;
}

/**
 * Conditions along a path: temperature and wind every 10 km, and land or sea every 0.5 km.
 * Outside the weather grid the nearest edge is used. With `reverse` the wind is turned around.
 */
export function pathConditions(wx, land, hour, from, bearing, reverse = false) {
  const g = wx.grid ?? GRID;
  const s = Math.sin(bearing * RAD), c = Math.cos(bearing * RAD), sign = reverse ? -1 : 1;
  const weather = Array.from({ length: RANGE / SEGMENT }, (_, i) => {
    const p = destination(from, bearing, (i + 0.5) * SEGMENT);
    const w = profileAt(wx, hour,
      clamp(p.lat, g.lat0, g.lat0 + (g.nlat - 1) * g.dlat), clamp(p.lon, g.lon0, g.lon0 + (g.nlon - 1) * g.dlon));
    return { temp: w.temp.map((t) => t.value), along: w.wind.map((v) => sign * (v.u * s + v.v * c)) };
  });
  const ground = [];
  for (let b = 0; b < BINS; b++) {
    const p = destination(from, bearing, (b + 0.5) * BIN);
    const onLand = isLand(land, p.lat, p.lon), to = (b + 1) * BIN;
    if (ground.at(-1)?.land === onLand) ground.at(-1).to = to; else ground.push({ to, land: onLand });
  }
  return { weather, ground };
}

function interpolate(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  let k = 1;
  while (k < xs.length - 1 && xs[k] < x) k++;
  return x >= xs[k] ? ys[k] : ys[k - 1] + ((ys[k] - ys[k - 1]) * (x - xs[k - 1])) / (xs[k] - xs[k - 1]);
}

const LOG_HEIGHTS = WIND_HEIGHTS.map(Math.log);

/** Effective sound speed by height: sound speed from temperature plus the wind along the path. */
export function soundSpeed({ temp, along }, z0 = ROUGHNESS.sea) {
  const top = TEMP_HEIGHTS.at(-1);
  return (z) => {
    const t = interpolate(TEMP_HEIGHTS, temp, z) - 0.0065 * Math.max(0, z - top);
    const w = z <= z0 ? 0
      : z < WIND_HEIGHTS[0] ? (along[0] * Math.log(z / z0)) / Math.log(WIND_HEIGHTS[0] / z0)
        : interpolate(LOG_HEIGHTS, along, Math.log(z));
    return 331.3 * Math.sqrt(1 + t / 273.15) + w;
  };
}

/** Level over a hard surface in still air at grazing incidence, relative to free field at 1 m. */
const hardSurface = (km) => 20 * Math.log10(2 / (km * 1000));

/**
 * Average over about ±11 % in distance. This stands in for averaging over a one-third octave band.
 * The energy average is taken around the local trend. Otherwise the louder, nearer points would dominate
 * where the level falls quickly, for example behind a coast.
 */
export function smooth(level) {
  const n = level.length;
  const span = (b) => [Math.floor((b + 0.5) * 0.89), Math.min(n, Math.floor((b + 0.5) * 1.11) + 1)];
  const total = [0];
  level.forEach((x, b) => total.push(total[b] + x));
  const trend = Array.from(level, (_, b) => { const [lo, hi] = span(b); return (total[hi] - total[lo]) / (hi - lo); });
  return Array.from(level, (_, b) => {
    const [lo, hi] = span(b);
    let sum = 0;
    for (let i = lo; i < hi; i++) sum += 10 ** ((level[i] - trend[i]) / 10);
    return trend[b] + 10 * Math.log10(sum / (hi - lo));
  });
}

/** Solver input for one frequency: a new segment wherever the weather or the ground changes. */
function segments({ weather, ground, soil = 'soft' }, hz) {
  const speed = weather.map((w) => ({ sea: soundSpeed(w, ROUGHNESS.sea), land: soundSpeed(w, ROUGHNESS.land) }));
  const impedance = groundImpedance(hz, SOIL[soil]);
  const ends = [...new Set([...weather.map((_, i) => (i + 1) * SEGMENT), ...ground.map((g) => g.to)])].sort((a, b) => a - b);
  return ends.map((to) => {
    const kind = ground.find((g) => g.to >= to).land ? 'land' : 'sea';
    return { to: to * 1000, c: speed[Math.ceil(to / SEGMENT) - 1][kind], impedance: kind === 'land' ? impedance : undefined };
  });
}

/**
 * Level minus sound power, by band and distance, along one direction.
 * With `heard`, the path starts at the listener and the wind must be reversed: sound takes the same
 * loss both ways if the wind is turned around, so one run gives the answer for a ship at any distance.
 * `only` limits the calculation to some bands.
 */
export function transfer(path, heard, { only = null, grid = SPEED } = {}) {
  const [zs, zr] = heard ? [EAR_HEIGHT, SHIP_HEIGHT] : [SHIP_HEIGHT, EAR_HEIGHT];
  return BANDS.map(({ hz, air, ztop }, i) => (only && !only.includes(i) ? null
    : smooth(solve(hz, segments(path, hz), zs, zr, RANGE * 1000, BIN * 1000, { ztop, floor: 6 - SHADOW, reach: (path.reach ?? RANGE) * 1000, ...grid })).map((x, b) => {
      const km = (b + 0.5) * BIN;
      return Math.max(x, hardSurface(km) - SHADOW) - 11 - air * km;
    })));
}

/** The paths to calculate for a table around `centre`. */
export function paths(wx, land, hour, centre, heard, { directions = DIRECTIONS, soil = 'soft' } = {}) {
  return Array.from({ length: directions }, (_, d) => ({ ...pathConditions(wx, land, hour, centre, (d * 360) / directions, heard), soil }));
}

/**
 * The order to calculate the paths of a table in: a fan that opens to both sides from the direction where the wind helps
 * the sound most. That is upwind of a listener and downwind of a ship. It follows the mean wind, so it also opens evenly
 * when the wind differs from place to place.
 */
export function fan(paths) {
  const n = paths.length;
  let north = 0, east = 0;
  paths.forEach(({ weather }, d) => {
    const tailwind = weather.reduce((sum, w) => sum + w.along[2], 0); // at 100 m
    north += tailwind * Math.cos((d / n) * 360 * RAD);
    east += tailwind * Math.sin((d / n) * 360 * RAD);
  });
  const middle = (Math.atan2(east, north) / (360 * RAD)) * n;
  const away = paths.map((_, d) => Math.abs(((((d - middle) % n) + 1.5 * n) % n) - n / 2));
  return [...paths.keys()].sort((a, b) => away[a] - away[b]);
}

/** Whether the two directions around a bearing are in a table that is still being filled. */
export function covers(table, bearing) {
  const d = Math.floor((bearing / 360) * table.length);
  return !!table[d % table.length] && !!table[(d + 1) % table.length];
}

/** Level minus sound power at a distance and bearing from the centre of a finished table. */
export function lookup(table, band, km, bearing) {
  const a = (bearing / 360) * table.length, a0 = Math.floor(a), fa = a - a0;
  const r = clamp(km / BIN - 0.5, 0, BINS - 1), r0 = Math.min(Math.floor(r), BINS - 2), fr = r - r0;
  const one = table[a0 % table.length][band], two = table[(a0 + 1) % table.length][band];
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
