// Compares the average traffic map with real ship positions on the same archive days.
//
//     node tools/check_traffic.mjs CACHE_DIR
//
// CACHE_DIR is the folder filled by tools/traffic.py. For each place and wind it prints, at 63 Hz:
// - how well the map of the other eleven days predicts the mean level of a day,
// - the predicted 10, 50 and 90 % levels next to those from real positions with random ship loudness,
// - how often the real level falls inside the predicted 10-90 % range (80 % is ideal).
import { readFileSync, readdirSync } from 'node:fs';
import * as N from '../site/js/noise.js';
import * as T from '../site/js/traffic.js';
import * as W from '../site/js/weather.js';

const read = (path) => JSON.parse(readFileSync(path));
const data = (name) => read(new URL(`../site/data/${name}.json`, import.meta.url));
const land = data('land'), file = data('traffic'), g = file.grid, STEPS = 144;
const days = readdirSync(process.argv[2]).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().map((f) => read(`${process.argv[2]}/${f}`));
const PLACES = [['Aarhus C', 56.154, 10.203], ['Helsingør', 56.036, 12.61], ['Korsør', 55.33, 11.14]];
const BAND = 1, { power, spread } = N.BANDS[BAND];

const points = W.GRID.nlat * W.GRID.nlon;
const uniform = (speed) => { // wind towards the east in m/s, logarithmic with height, normal cooling with height
  const field = (heights, f) => heights.map((z) => new Float32Array(points).fill(f(z)));
  return { grid: W.GRID, temp: field(W.TEMP_HEIGHTS, (z) => 8 - 0.0065 * z), v: field(W.WIND_HEIGHTS, () => 0),
    u: field(W.WIND_HEIGHTS, (z) => (speed * Math.log(z / 2e-4)) / Math.log(10 / 2e-4)) };
};
const dB = (x) => 10 * Math.log10(x || 1e-9);
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const normal = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());

for (const [name, lat, lon] of PLACES) for (const [wind, speed] of [['east 8 m/s', -8], ['west 8 m/s', 8]]) {
  const place = { lat, lon };
  const table = N.paths(uniform(speed), land, 0, place, true).map((p) => N.transfer(p, true, { only: [BAND] }));
  const energy = (p) => { const o = N.offset(place, p); return o.km > N.RANGE ? 0 : 10 ** ((power + N.lookup(table, BAND, o.km, o.bearing)) / 10); };
  const centre = (x, from, step) => from + (Math.floor((x - from) / step) + 0.5) * step;

  const real = days.map((d) => d.reduce((s, [, , a, b]) => s + energy({ lat: a, lon: b }), 0) / STEPS);
  const mapped = days.map((d) => d.reduce((s, [, , a, b]) => s + energy({ lat: centre(a, g.lat0, g.dlat), lon: centre(b, g.lon0, g.dlon) }), 0) / STEPS);
  const errors = days.map((_, k) => dB(real[k]) - dB(mapped.reduce((s, x, j) => s + (j === k ? 0 : x), 0) / (days.length - 1)));

  const cells = T.nearby(T.decodeTraffic(file), place), p = T.combine(table, cells, T.drawMoments(cells), false).bands[0];
  const levels = days.flatMap((d) => {
    const loudness = {}, sum = new Float64Array(STEPS);
    for (const [t, id, a, b] of d) sum[t] += energy({ lat: a, lon: b }) * (loudness[id] ??= 10 ** ((-0.05 * Math.LN10 * spread ** 2 + spread * normal()) / 10));
    return [...sum].map(dB);
  }).sort((a, b) => a - b);
  const share = levels.filter((x) => x >= p.low && x <= p.high).length / levels.length;
  console.log(`${name}, ${wind}: day mean off by ${Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / errors.length).toFixed(1)} dB rms, ${Math.max(...errors.map(Math.abs)).toFixed(1)} at worst`
    + ` | predicted ${[p.low, p.middle, p.high].map(Math.round).join('/')} dB, from real positions ${[0.1, 0.5, 0.9].map((q) => Math.round(levels[Math.floor(q * levels.length)])).join('/')} dB, ${Math.round(share * 100)} % inside`);
}
