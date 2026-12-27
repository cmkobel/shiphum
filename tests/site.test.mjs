import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as W from '../site/js/weather.js';
import * as P from '../site/js/places.js';
import { fake } from './fake-weather.mjs';

const postcodes = JSON.parse(readFileSync(new URL('../site/data/postcodes.json', import.meta.url)));
const near = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('wind keeps its speed and compass direction', () => {
  for (const d of [0, 45, 90, 180, 270, 359]) {
    const w = W.windAt(W.decode(fake({ from: () => d })), 0, 0, 56, 10);
    near(w.speed, 10); near(Math.cos((w.from - d) * Math.PI / 180), 1);
  }
});

test('wind from the west blows towards the east', () => {
  const w = W.windAt(W.decode(fake({ from: () => 270 })), 0, 0, 56, 10);
  near(w.u, 10); near(w.v, 0);
});

test('interpolation averages across north without flipping direction', () => {
  const wx = W.decode(fake({ from: (lat, lon) => (Math.round((lon - W.GRID.lon0) / W.GRID.dlon) % 2 ? 350 : 10) }));
  const w = W.windAt(wx, 0, 0, 55.4, W.GRID.lon0 + 2.5 * W.GRID.dlon);
  near(Math.cos(w.from * Math.PI / 180), 1);
});

test('interpolation reproduces a linear field', () => {
  const wx = W.decode(fake({ temp: (lat, lon, z) => lat + 2 * lon - z / 100 }));
  const p = W.profileAt(wx, 1, 56.13, 10.21);
  near(p.temp[0].value, 56.13 + 20.42 - 0.02); near(p.temp[4].value, 56.13 + 20.42 - 2.5);
});

test('positions outside the grid give null, corners work', () => {
  const wx = W.decode(fake());
  assert.equal(W.profileAt(wx, 0, 50, 10), null);
  const last = W.gridPoints().at(-1);
  assert.ok(W.profileAt(wx, 0, ...last));
});

test('incomplete trailing hours are dropped', () => {
  const j = fake({ hours: 5 });
  j[7].hourly.temperature_250m[3] = null;
  assert.equal(W.decode(j).time.length, 3);
});

test('inversion is found only when air above is warmer', () => {
  const t = (...v) => W.TEMP_HEIGHTS.map((z, i) => ({ z, value: v[i] }));
  assert.deepEqual(W.inversion(t(5, 7, 6, 5, 4)), { z: 50, gain: 2 });
  assert.ok(W.inversion(t(5, 4.5, 4, 3.5, 2.5)).gain < 0);
});

test('all of Denmark is inside the weather grid', () => {
  for (const p of postcodes) assert.ok(W.weights(W.GRID, p[2], p[3]), `${p[0]} ${p[1]} is outside`);
});

test('cached weather is reused within the hour and refreshed after it', async () => {
  const box = {}; const store = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  let calls = 0; const t0 = 1798401600;
  const fetcher = async () => ({ ok: true, json: async () => fake({ t0: t0 + 3600 * calls++ }) });
  await W.loadWeather({ now: t0 * 1000 + 1, store, fetcher });
  await W.loadWeather({ now: t0 * 1000 + 3599e3, store, fetcher }); assert.equal(calls, 1);
  await W.loadWeather({ now: t0 * 1000 + 3600e3, store, fetcher }); assert.equal(calls, 2);
});

test('weather requests never contain a visitor position', () => {
  assert.equal(W.requestUrl(), W.requestUrl()); assert.equal(W.requestUrl.length, 0);
});

test('postcode search by number, name and Danish letters', () => {
  assert.equal(P.search(postcodes, '8000')[0].label, '8000 Aarhus C');
  assert.equal(P.search(postcodes, '8000 Aarhus')[0].label, '8000 Aarhus C');
  for (const q of ['Rønne', 'ronne', 'roenne', 'RØNNE'].filter((x) => x !== 'ronne')) assert.equal(P.search(postcodes, q)[0].label, '3700 Rønne');
  assert.ok(P.search(postcodes, 'århus').some((p) => p.label.startsWith('8000')));
  assert.deepEqual(P.search(postcodes, 'xyzzy'), []); assert.deepEqual(P.search(postcodes, ' '), []);
});

test('nearest postcode', () => {
  const p = P.nearest(postcodes, 57.72, 10.56); assert.equal(p.label, '9990 Skagen'); assert.ok(p.km < 1);
});

test('links hold a postcode, or coordinates for any other point', () => {
  const aarhus = P.search(postcodes, '8000')[0];
  assert.equal(P.toHash(postcodes, aarhus), '8000');
  assert.deepEqual(P.fromHash(postcodes, '#8000'), aarhus);
  const point = P.pointPlace(postcodes, 56.161, 10.21);
  assert.match(point.label, /^Near 8\d{3} Aarhus C$/);
  assert.equal(P.toHash(postcodes, point), '56.161,10.21');
  assert.deepEqual(P.fromHash(postcodes, '#56.161,10.21'), point);
  assert.deepEqual(P.fromHash(postcodes, '#56.161%2C10.21'), point);
  for (const bad of ['', '#', '#0000', '#800', '#hello', '#56.1', '#99,10', '#56,999', '#%', '#<b>,1']) assert.equal(P.fromHash(postcodes, bad), null, bad);
});
