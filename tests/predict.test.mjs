import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pastUrl, predict } from '../tools/predict.mjs';
import { BANDS } from '../site/js/noise.js';
import { decode, gridPoints, requestUrl } from '../site/js/weather.js';
import { fake } from './fake-weather.mjs';

const land = JSON.parse(readFileSync(new URL('../site/data/land.json', import.meta.url)));

test('past weather is asked for as on the site: the same fixed grid and values, only other hours', () => {
  const past = new URL(pastUrl('2026-12-20', '2026-12-21')).searchParams, site = new URL(requestUrl()).searchParams;
  assert.deepEqual([past.get('start_date'), past.get('end_date')], ['2026-12-20', '2026-12-21']);
  assert.equal(past.get('latitude'), gridPoints().map((p) => p[0]).join(',')); assert.equal(past.get('longitude'), gridPoints().map((p) => p[1]).join(','));
  for (const name of ['start_date', 'end_date']) past.delete(name);
  site.delete('forecast_hours');
  assert.deepEqual([...past], [...site]);
});

test('a prediction has a level per band, for both grounds, at a time in UTC', () => {
  const wx = decode(fake({ from: () => 90, speed: () => 5 })), place = { lat: 56.154, lon: 10.203 };
  const rows = predict(wx, 1, place, [{ kind: 'cargo', lat: 56.1, lon: 10.6, ships: 2 }], land);
  assert.equal(rows.length, 2 * 2 * BANDS.length);
  assert.ok(rows.every((r) => r.time === new Date(wx.time[1] * 1000).toISOString().replace(':00.000Z', 'Z') && r.low <= r.typical && r.typical <= r.high));
  const find = (ground, where) => rows.find((r) => r.ground === ground && r.where === where && r.hz === 63);
  assert.ok(find('hard', 'outdoors').high > find('soft', 'outdoors').high);
  assert.ok(Math.abs(find('soft', 'outdoors').high - find('soft', 'indoors').high - BANDS[1].house) < 1e-6);
});
