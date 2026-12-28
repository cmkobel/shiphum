// Predicts the ship hum at one place for hours in the past, to compare with notes and recordings (steps 4 and 5 in README.md).
//
//     node tools/predict.mjs PLACE FROM [TO]
//     node tools/predict.mjs 8000 2026-12-20T21 2026-12-21T06 > prediction.csv
//
// PLACE is a postcode or lat,lon. FROM and TO are hours in UTC, 2024-06-28T12 or later. Each hour takes several seconds.
//
// Weather is the archived DMI forecast [openmeteo], the first hours of each model run, so it is closer to the real weather
// than a forecast made two days ahead. It is fetched for the same fixed grid as on the site, so the place never leaves this
// computer. It is not in the output either, but do not commit predictions for anyone's home.
// Traffic is the same average as on the site, whatever the date. Low and high only cover which ships are there and how loud
// they are, not errors in the weather or the model.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DIRECTIONS, SOIL, paths, transfer } from '../site/js/noise.js';
import { fromHash } from '../site/js/places.js';
import { combine, decodeTraffic, drawMoments, nearby, reaches } from '../site/js/traffic.js';
import { GRID, decode, requestUrl, weights } from '../site/js/weather.js';

const ARCHIVE = '2024-06-28T12'; // the first hour with wind and temperature at all heights

/** The site's weather request, for past days. Dates as YYYY-MM-DD, both included. */
export function pastUrl(from, to) {
  const url = new URL(requestUrl());
  url.host = 'historical-forecast-api.open-meteo.com';
  url.searchParams.delete('forecast_hours');
  url.searchParams.set('start_date', from);
  url.searchParams.set('end_date', to);
  return url.href;
}

/** Predicted levels for one hour, calculated as on the site: one row per ground, listening place and band. */
export function predict(wx, hour, place, cells, land) {
  const near = nearby(cells, place), moments = drawMoments(near), far = reaches(near, DIRECTIONS); // only directions with ships
  const time = `${new Date(wx.time[hour] * 1000).toISOString().slice(0, 13)}:00Z`;
  return Object.keys(SOIL).flatMap((ground) => {
    const table = paths(wx, land, hour, place, true, { soil: ground }).map((p, d) => (far[d] ? transfer({ ...p, reach: far[d] }, true) : undefined));
    return ['outdoors', 'indoors'].flatMap((where) => {
      const { bands, audible } = combine(table, near, moments, where === 'indoors');
      return bands.map((b) => ({ time, ground, where, hz: b.hz, low: b.low, typical: b.middle, high: b.high, threshold: b.hearing, audible }));
    });
  });
}

async function main([where, from, to = from]) {
  const seconds = (text) => (/^\d{4}-\d\d-\d\dT\d\d$/.test(text) ? Date.parse(`${text}:00Z`) / 1000 : NaN);
  const [first, last] = [from, to].map(seconds);
  if (!where || !(first <= last)) throw new Error('Usage: node tools/predict.mjs PLACE FROM [TO], with hours in UTC such as 2026-12-20T21');
  if (first < seconds(ARCHIVE)) throw new Error(`The weather archive starts at ${ARCHIVE}`);
  const data = (name) => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url)));
  const place = fromHash(data('postcodes'), where);
  if (!place || !weights(GRID, place.lat, place.lon)) throw new Error('PLACE must be a Danish postcode, or lat,lon in or near Denmark');

  const res = await fetch(pastUrl(from.slice(0, 10), to.slice(0, 10))), json = await res.json();
  if (!res.ok) throw new Error(`Weather service answered ${res.status}: ${json.reason ?? ''}`);
  const wx = decode(json), cells = decodeTraffic(data('traffic')), land = data('land');
  console.log('time_utc,ground,where,band_hz,low_db,typical_db,high_db,threshold_db,audible_share_any_band');
  for (let t = first; t <= last; t += 3600) {
    const hour = wx.time.indexOf(t);
    if (hour < 0) throw new Error(`No weather for ${new Date(t * 1000).toISOString()}`);
    for (const r of predict(wx, hour, place, cells, land))
      console.log([r.time, r.ground, r.where, r.hz, ...[r.low, r.typical, r.high, r.threshold].map((x) => x.toFixed(1)), r.audible.toFixed(3)].join(','));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((err) => { console.error(err.message); process.exitCode = 1; });
