// Adds up the noise of average ship traffic at one place. No DOM access.
// Data: site/data/traffic.json, made by tools/traffic.py from the Danish AIS archive [dma-ais].
import { BANDS, RANGE, lookup, offset } from './noise.js';

const KINDS = ['cargo', 'passenger'];

/** Turn the packed file into cells: position, and the average number of ships there at any moment. */
export function decodeTraffic(json) {
  const { lat0, lon0, dlat, dlon, nlon } = json.grid;
  const cells = [];
  for (const kind of KINDS)
    for (let k = 0; k < json[kind].length; k += 2) {
      const id = json[kind][k];
      cells.push({ kind, lat: lat0 + (Math.floor(id / nlon) + 0.5) * dlat, lon: lon0 + ((id % nlon) + 0.5) * dlon, ships: json[kind][k + 1] / 1000 });
    }
  return cells;
}

/** Cells within reach of a place, with distance and bearing. */
export function nearby(cells, place, range = RANGE) {
  return cells.map((c) => ({ ...c, ...offset(place, c) })).filter((c) => c.km <= range);
}

/**
 * How far each direction must be calculated to cover all cells, in km. Zero if no cell needs it. The margin is for the
 * smoothing over distance. The first direction always gets at least a little, so that a table is never empty.
 */
export function reaches(cells, directions) {
  const far = new Array(directions).fill(0);
  far[0] = 1;
  for (const { km, bearing } of cells) {
    const d = Math.floor((bearing / 360) * directions);
    for (const i of [d % directions, (d + 1) % directions]) far[i] = Math.max(far[i], Math.min(km * 1.25 + 2, RANGE));
  }
  return far;
}

/** Small repeatable random generator, so that the same choices always give the same numbers. */
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MOMENTS = 600;

/**
 * Draw many random moments: which cells hold a ship, and how loud each ship is. This does not depend on the
 * weather, so the same moments are used for every hour.
 */
export function drawMoments(cells) {
  const next = random(1);
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  const cumulative = [];
  let total = 0;
  for (const c of cells) cumulative.push(total += c.ships);
  return Array.from({ length: MOMENTS }, () => {
    const ships = [];
    // Ships arrive independently: draw exponential gaps along the cumulative sum.
    for (let x = -Math.log(1 - next()); x < total; x -= Math.log(1 - next())) {
      let lo = 0, hi = cumulative.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cumulative[mid] > x) hi = mid; else lo = mid + 1; }
      ships.push({ cell: lo, loudness: normal() });
    }
    return ships;
  });
}

const dB = (x) => (x > 0 ? 10 * Math.log10(x) : -Infinity);
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

/**
 * Level of all ships together at the place, for each calculated band.
 * mean: energy average over time. low, middle, high: exceeded 90, 50 and 10 % of the time.
 * audible: share of the time that at least one band is above the hearing threshold.
 */
export function combine(table, cells, moments, indoors) {
  const bands = BANDS.map((_, i) => i).filter((i) => table[0][i]);
  const heard = new Uint8Array(moments.length);
  const result = bands.map((i) => {
    const b = BANDS[i], house = indoors ? b.house : 0;
    const single = cells.map((c) => 10 ** ((b.power - house + lookup(table, i, c.km, c.bearing)) / 10));
    // With this median the average ship has the measured mean power.
    const median = -0.05 * Math.LN10 * b.spread ** 2;
    const levels = moments.map((ships, m) => {
      const level = dB(ships.reduce((s, { cell, loudness }) => s + single[cell] * 10 ** ((median + b.spread * loudness) / 10), 0));
      if (level > b.hearing) heard[m] = 1;
      return level;
    }).sort((x, y) => x - y);
    const sum = (kind) => dB(cells.reduce((s, c, k) => s + (c.kind === kind ? c.ships * single[k] : 0), 0));
    return {
      hz: b.hz, hearing: b.hearing, low: quantile(levels, 0.1), middle: quantile(levels, 0.5), high: quantile(levels, 0.9),
      mean: dB(cells.reduce((s, c, k) => s + c.ships * single[k], 0)), cargo: sum('cargo'), passenger: sum('passenger'),
    };
  });
  return { bands: result, audible: heard.reduce((s, x) => s + x, 0) / moments.length };
}
