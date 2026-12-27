import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, stillAir } from '../site/js/pe.js';
import * as N from '../site/js/noise.js';
import { GRID, TEMP_HEIGHTS, WIND_HEIGHTS, gridPoints } from '../site/js/weather.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a.toFixed(2)} is not within ${tol} of ${b.toFixed(2)}`);
const at = (row, km) => row[Math.floor(km / N.BIN)];
/** Same weather along the whole path. Wind follows a log profile from its 10 m value. */
const path = (wind10, warmPer100m = -0.65) => Array.from({ length: 8 }, (_, i) => ({
  to: (i + 1) * 10000,
  temp: [2, 50, 100, 150, 250].map((z) => 8 + (warmPer100m * z) / 100),
  along: [10, 50, 100, 150, 250].map((z) => (wind10 * Math.log(z / 2e-4)) / Math.log(10 / 2e-4)),
}));

test('solver matches the exact solution in still air', () => {
  for (const f of [31.5, 63, 125]) {
    const got = solve(f, [{ to: 10000, c: () => 340 }], 40, 2, 10000, 500, { ztop: 700, ppw: 5, stepLam: 2 });
    for (let b = 4; b < 20; b++) {
      let e = 0;
      for (let i = 0; i < 50; i++) e += 10 ** (stillAir(f, 340, 40, 2, (b + (i + 0.5) / 50) * 500) / 10);
      near(got[b], 10 * Math.log10(e / 50), 0.7);
    }
  }
});

test('the loss is the same from ship to listener and back with the wind reversed', () => {
  for (const wind of [6, 0.5, -1]) {
    const there = N.transfer(path(wind), false), back = N.transfer(path(wind), true);
    N.BANDS.forEach((b, i) => { for (const km of [5, 15, 30, 60]) near(at(there[i], km), at(back[i], km), 1.5); });
  }
});

test('a finer and taller grid gives the same levels, also in light wind', () => {
  for (const p of [path(8), path(2), path(1), path(0, 0), path(-2, 2)]) {
    const fast = N.transfer(p), fine = N.transfer(p, false, { ppw: 8, stepLam: 1, ztop: 1800 });
    N.BANDS.forEach((b, i) => {
      const d = Array.from(fast[i], (x, k) => x - fine[i][k]).slice(4); // from 2 km
      const rms = Math.sqrt(d.reduce((sum, x) => sum + x * x, 0) / d.length);
      assert.ok(rms < 0.5, `${b.hz} Hz: ${rms.toFixed(2)} dB rms`);
    });
  }
});

test('sound carries further downwind than upwind, and a warm layer above helps', () => {
  const down = N.transfer(path(6))[1], up = N.transfer(path(-6))[1];
  const still = N.transfer(path(0))[1], warm = N.transfer(path(0, 2))[1];
  assert.ok(at(down, 20) > at(up, 20) + 15); assert.ok(at(warm, 20) > at(still, 20) + 5);
});

test('upwind levels stop 25 dB below a hard surface in still air', () => {
  const up = [N.transfer(path(-8))];
  const table = Array(N.DIRECTIONS).fill(up[0]);
  near(at(up[0][1], 20.25), 20 * Math.log10(2 / 20250) - 25 - 11 - 0.11 * 20.25, 0.01);
  assert.equal(N.isShadow(table, 1, 20, 0), true);
  assert.equal(N.isShadow(Array(N.DIRECTIONS).fill(N.transfer(path(6))), 1, 20, 0), false);
});

test('distance, bearing and destination agree', () => {
  const a = { lat: 56.157, lon: 10.21 };
  for (const [bearing, km] of [[0, 10], [90, 50], [200, 80], [315, 33]]) {
    const o = N.offset(a, N.destination(a, bearing, km));
    near(o.km, km, 0.01); near(o.bearing, bearing, 0.01);
  }
  near(N.offset(a, { lat: 56.157, lon: 11.21 }).bearing, 90, 0.01);
});

test('wind along the path has the right sign', () => {
  const np = gridPoints().length;
  const wx = { grid: GRID, temp: TEMP_HEIGHTS.map(() => new Float32Array(np).fill(5)), u: WIND_HEIGHTS.map(() => new Float32Array(np).fill(7)), v: WIND_HEIGHTS.map(() => new Float32Array(np)) };
  const a = { lat: 56.157, lon: 10.21 }; // wind blows towards the east
  near(N.pathWeather(wx, 0, a, 90)[0].along[0], 7, 1e-3);
  near(N.pathWeather(wx, 0, a, 270)[3].along[2], -7, 1e-3);
  near(N.pathWeather(wx, 0, a, 90, true)[0].along[0], -7, 1e-3);
  near(N.pathWeather(wx, 0, a, 0)[0].along[0], 0, 1e-3);
  assert.equal(N.pathWeather(wx, 0, { lat: 54.5, lon: 15.7 }, 180).length, 8); // leaves the weather grid
});

test('lookup interpolates between directions and distances and wraps at north', () => {
  const table = Array.from({ length: N.DIRECTIONS }, (_, d) => N.BANDS.map(() => Array.from({ length: 160 }, (_, b) => (d === 47 ? 10 : 0) + b)));
  const step = 360 / N.DIRECTIONS;
  near(N.lookup(table, 0, 10.25, 0), 20, 1e-9); near(N.lookup(table, 0, 10.5, 0), 20.5, 1e-9);
  near(N.lookup(table, 0, 10.25, 360 - step / 2), 25, 1e-9);
});

test('levels: indoors is quieter, the margin is the loudest band', () => {
  const table = Array(N.DIRECTIONS).fill(N.transfer(path(6)));
  const out = N.levels(table, 30, 10, false), inside = N.levels(table, 30, 10, true);
  out.forEach((b, i) => { near(b.level - inside[i].level, N.BANDS[i].house, 1e-6); assert.ok(b.low < b.level && b.level < b.high); });
  near(N.margin(table, 30, 10, false), Math.max(...out.map((b) => b.margin)), 1e-6);
});
