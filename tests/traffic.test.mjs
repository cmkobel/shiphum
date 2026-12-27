import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../site/js/traffic.js';
import { BANDS } from '../site/js/noise.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a.toFixed(2)} is not within ${tol} of ${b.toFixed(2)}`);
const file = JSON.parse(readFileSync(new URL('../site/data/traffic.json', import.meta.url)));
const flat = (loss) => Array.from({ length: 8 }, () => BANDS.map(() => new Array(160).fill(loss)));
const cell = (ships, kind = 'cargo') => ({ kind, km: 30, bearing: 90, ships });

test('traffic file: twelve days, busy lanes, no single ships', () => {
  assert.equal(file.days.length, 12);
  const cells = T.decodeTraffic(file), total = cells.reduce((s, c) => s + c.ships, 0);
  assert.ok(total > 150 && total < 350, String(total));
  const here = T.nearby(cells, { lat: 56.08, lon: 11.13 }).filter((c) => c.km < 5).reduce((s, c) => s + c.ships, 0);
  const empty = T.nearby(cells, { lat: 56.3, lon: 9.4 }).filter((c) => c.km < 20).reduce((s, c) => s + c.ships, 0);
  assert.ok(here > 0.3, String(here)); assert.equal(empty, 0); // the lane, and the middle of Jutland
  assert.deepEqual(Object.keys(file).sort(), ['cargo', 'days', 'grid', 'min_length', 'passenger', 'source']);
});

test('average number of ships in the drawn moments matches the map', () => {
  const cells = [cell(2), cell(0.5), cell(4, 'passenger')], moments = T.drawMoments(cells);
  near(moments.reduce((s, m) => s + m.length, 0) / moments.length, 6.5, 0.3);
  near(moments.reduce((s, m) => s + m.filter((x) => x.cell === 1).length, 0) / moments.length, 0.5, 0.1);
});

test('ten ships give 10 dB more than one', () => {
  const at = (n) => T.combine(flat(-90), [cell(n)], T.drawMoments([cell(n)]), false).bands[1].mean;
  near(at(1), BANDS[1].power - 90, 1e-6); near(at(10) - at(1), 10, 1e-6);
});

test('drawn moments average to the mean energy', () => {
  const cells = [cell(20)], b = T.combine(flat(-90), cells, T.drawMoments(cells), false).bands[2];
  assert.ok(b.low < b.middle && b.middle < b.high); near(b.middle, b.mean, 2.5);
});

test('audible share runs from never to always, and indoors is quieter', () => {
  const cells = [cell(15)], moments = T.drawMoments(cells);
  assert.equal(T.combine(flat(-160), cells, moments, false).audible, 0); assert.equal(T.combine(flat(-60), cells, moments, false).audible, 1);
  near(T.combine(flat(-90), cells, moments, false).bands[0].middle - T.combine(flat(-90), cells, moments, true).bands[0].middle, BANDS[0].house, 1e-6);
});

test('no ships means silence', () => {
  const out = T.combine(flat(-60), [], T.drawMoments([]), false);
  assert.equal(out.audible, 0); assert.equal(out.bands[0].middle, -Infinity);
});

test('directions without ships can be left out of a table', () => {
  const cells = [{ ...cell(1), bearing: 95, km: 40 }, { ...cell(2), bearing: 352, km: 10 }], far = T.reaches(cells, 8);
  assert.deepEqual(far.map(Math.round), [15, 0, 52, 52, 0, 0, 0, 15]);
  const full = flat(-90), some = full.map((row, d) => (far[d] ? row : undefined)), moments = T.drawMoments(cells);
  assert.deepEqual(T.combine(some, cells, moments, false), T.combine(full, cells, moments, false));
  assert.equal(T.combine([full[0]], [], T.drawMoments([]), false).audible, 0);
});
