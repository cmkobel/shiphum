import test from 'node:test';
import assert from 'node:assert/strict';
import { groundImpedance, solve, stillAir } from '../site/js/pe.js';
import * as N from '../site/js/noise.js';
import { readFileSync } from 'node:fs';
import * as W from '../site/js/weather.js';
import { fake } from './fake-weather.mjs';

const { GRID, TEMP_HEIGHTS, WIND_HEIGHTS, gridPoints } = W;
const land = JSON.parse(readFileSync(new URL('../site/data/land.json', import.meta.url)));

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a.toFixed(2)} is not within ${tol} of ${b.toFixed(2)}`);
const at = (row, km) => row[Math.floor(km / N.BIN)];
/** Same weather along the whole path. Wind follows a log profile from its 10 m value. */
const path = (wind10, warmPer100m = -0.65, ground = [{ to: 80, land: false }]) => ({ ground, weather: Array.from({ length: 8 }, () => ({
  temp: [2, 50, 100, 150, 250].map((z) => 8 + (warmPer100m * z) / 100),
  along: [10, 50, 100, 150, 250].map((z) => (wind10 * Math.log(z / 2e-4)) / Math.log(10 / 2e-4)),
})) });
const coast = [{ to: 60, land: false }, { to: 80, land: true }]; // a ship 60 km out, then 20 km of land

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

test('solver matches a published case with refraction over soft ground', () => {
  // [gilbert1989, Figure 3]: 40 Hz, source at 2 m, receiver at 1 m, sound speed rising 0.12 m/s per metre up to 100 m.
  const impedance = groundImpedance(40, 200);
  near(impedance[0], 31.4, 0.1); near(impedance[1], 38.5, 0.1);
  const segment = { to: 5000, c: (z) => 330 + 0.12 * Math.min(z, 100), impedance };
  const level = Array.from(solve(40, [segment], 2, 1, 5000, 10, { ppw: 10, stepLam: 0.5, ztop: 600 }), (x, b) => x + 20 * Math.log10((b + 0.5) * 10));
  // Peaks read from the figure by eye: distance in km, level relative to free field in dB.
  for (const [km, dB] of [[0.80, 15.0], [1.31, 17.7], [1.62, 14.9], [2.21, 17.0], [2.62, 12.4], [2.95, 16.3], [3.53, 15.7], [3.93, 9.7], [4.27, 14.9], [4.83, 10.6]]) {
    const from = Math.round(km * 100) - 10, part = level.slice(from, from + 21), top = Math.max(...part);
    near(top, dB, 1); near((from + part.indexOf(top)) / 100, km, 0.04);
  }
});

test('the loss is the same from ship to listener and back with the wind reversed', () => {
  for (const wind of [6, 0.5, -1]) {
    const there = N.transfer(path(wind), false), back = N.transfer(path(wind), true);
    N.BANDS.forEach((b, i) => { for (const km of [5, 15, 30, 60]) near(at(there[i], km), at(back[i], km), 1.5); });
  }
  // Now with a coast on the way: sea first from the ship, land first from the listener.
  const there = N.transfer(path(6, -0.65, [{ to: 30, land: false }, { to: 80, land: true }]), false);
  const back = N.transfer(path(6, -0.65, [{ to: 10, land: true }, { to: 80, land: false }]), true);
  N.BANDS.forEach((b, i) => near(at(there[i], 40), at(back[i], 40), b.hz > 100 ? 4 : 1.5));
});

test('land takes away more than sea', () => {
  const sea = N.transfer(path(6)), land = N.transfer(path(6, -0.65, [{ to: 80, land: true }]));
  N.BANDS.forEach((b, i) => assert.ok(at(sea[i], 20) > at(land[i], 20) + 3));
});

test('a finer and taller grid gives the same levels, also in light wind', () => {
  for (const p of [path(8), path(2), path(1), path(0, 0), path(-2, 2), path(6, -0.65, coast)]) {
    const fast = N.transfer(p), fine = N.transfer(p, false, { grid: { ppw: 8, stepLam: 1, ztop: 1800 } });
    N.BANDS.forEach((b, i) => {
      const d = Array.from(fast[i], (x, k) => x - fine[i][k]).slice(4); // from 2 km
      const rms = Math.sqrt(d.reduce((sum, x) => sum + x * x, 0) / d.length);
      assert.ok(rms < 0.6, `${b.hz} Hz: ${rms.toFixed(2)} dB rms`);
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
  const along = (bearing, reverse) => N.pathConditions(wx, land, 0, a, bearing, reverse).weather;
  near(along(90)[0].along[0], 7, 1e-3); near(along(270)[3].along[2], -7, 1e-3);
  near(along(90, true)[0].along[0], -7, 1e-3); near(along(0)[0].along[0], 0, 1e-3);
  assert.equal(N.pathConditions(wx, land, 0, { lat: 54.5, lon: 15.7 }, 180).weather.length, 8); // leaves the weather grid
});

test('land and sea are where they should be', () => {
  for (const [lat, lon] of [[56.154, 10.203], [55.85, 10.6], [55.68, 12.55], [55.13, 14.92], [56.7, 11.56]]) assert.equal(N.isLand(land, lat, lon), true, `${lat} ${lon}`);
  for (const [lat, lon] of [[56.13, 10.35], [56.08, 11.13], [55.33, 11], [56, 7], [55.8, 12.72], [40, 10]]) assert.equal(N.isLand(land, lat, lon), false, `${lat} ${lon}`);
  const { ground } = N.pathConditions({ ...W.decode(fake()) }, land, 0, { lat: 56.154, lon: 10.203 }, 98);
  assert.equal(ground[0].land, true); assert.equal(ground[1].land, false); assert.equal(ground.at(-1).to, 80);
});

test('lookup interpolates between directions and distances and wraps at north', () => {
  const table = Array.from({ length: N.DIRECTIONS }, (_, d) => N.BANDS.map(() => Array.from({ length: 160 }, (_, b) => (d === 47 ? 10 : 0) + b)));
  const step = 360 / N.DIRECTIONS;
  near(N.lookup(table, 0, 10.25, 0), 20, 1e-9); near(N.lookup(table, 0, 10.5, 0), 20.5, 1e-9);
  near(N.lookup(table, 0, 10.25, 360 - step / 2), 25, 1e-9);
});

test('smoothing keeps a steep trend and averages the energy of ripples', () => {
  const steep = Array.from({ length: 160 }, (_, b) => -2 * b);
  near(N.smooth(steep)[80], -160, 0.2);
  const ripple = Array.from({ length: 160 }, (_, b) => (b % 2 ? 0 : -20));
  near(N.smooth(ripple)[120], 10 * Math.log10((1 + 0.01) / 2), 0.6);
});

test('levels: indoors is quieter, the margin is the loudest band', () => {
  const table = Array(N.DIRECTIONS).fill(N.transfer(path(6)));
  const out = N.levels(table, 30, 10, false), inside = N.levels(table, 30, 10, true);
  out.forEach((b, i) => { near(b.level - inside[i].level, N.BANDS[i].house, 1e-6); assert.ok(b.low < b.level && b.level < b.high); });
  near(N.margin(table, 30, 10, false), Math.max(...out.map((b) => b.margin)), 1e-6);
});

test('hard ground on land carries sound further than soft ground', () => {
  const over = (land, soil) => N.transfer({ ...path(6, -0.65, [{ to: 80, land }]), soil }, true, { only: [1] })[1];
  const soft = over(true, 'soft'), hard = over(true, 'hard');
  assert.ok(at(hard, 20) > at(soft, 20) + 5);
  assert.deepEqual(over(true), soft); // soft is the start value
});

test('stopping early where nothing is left to hear does not change the levels', () => {
  const whole = { ppw: 5, stepLam: 1.4, floor: -Infinity };
  const shift = { ...path(-6), weather: [...path(-6).weather.slice(0, 3), ...path(8, 1).weather.slice(3)] }; // against the wind, then with it
  for (const p of [path(-8), path(0), path(1), path(-3, -0.65, coast), shift]) {
    const fast = N.transfer(p, true), all = N.transfer(p, true, { grid: whole });
    N.BANDS.forEach((b, i) => fast[i].forEach((x, k) => near(x, all[i][k], 0.1)));
  }
});

test('a limited reach gives the same levels up to that distance', () => {
  const all = N.transfer(path(5), true, { only: [1] })[1], part = N.transfer({ ...path(5), reach: 32 }, true, { only: [1] })[1];
  for (let km = 0; km < 24; km += 0.5) near(at(part, km), at(all, km), 0.05);
});

test('a bearing is covered when the directions on both sides are calculated', () => {
  const rows = new Array(8);
  rows[7] = rows[0] = [];
  assert.deepEqual([315, 350, 359.9, 0, 10, 300].map((b) => N.covers(rows, b)), [true, true, true, false, false, false]);
});

test('the directions are calculated as a fan that opens from where the wind helps', () => {
  // Wind from the west, but stronger in some directions than in others.
  const blowing = (sign) => Array.from({ length: 16 }, (_, d) => {
    const along = sign * (8 + 3 * (d % 2)) * Math.sin((d / 16) * 2 * Math.PI);
    return { weather: Array.from({ length: 8 }, () => ({ along: Array(5).fill(along) })) };
  });
  for (const [sign, first] of [[-1, 12], [1, 4]]) { // to a listener: from the west; from a ship: to the east
    const order = N.fan(blowing(sign));
    assert.equal(order[0], first);
    assert.deepEqual([...order].sort((a, b) => a - b), [...Array(16).keys()]);
    for (let k = 1; k < 16; k++) { // always one connected piece
      const done = new Set(order.slice(0, k));
      assert.equal([...done].filter((d) => !done.has((d + 1) % 16)).length, 1);
    }
  }
});
