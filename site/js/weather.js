// Weather for all of Denmark, loaded once on a coarse grid and interpolated here.
// A visitor's own position is therefore never part of a weather request.
// Data: DMI HARMONIE AROME through Open-Meteo, see [openmeteo] and [dmi-harmonie] in REFERENCES.md.

export const GRID = { lat0: 54.4, dlat: 0.5, nlat: 8, lon0: 7.8, dlon: 0.8, nlon: 11 };
export const TEMP_HEIGHTS = [2, 50, 100, 150, 250]; // metres
export const WIND_HEIGHTS = [10, 50, 100, 150, 250]; // metres
export const HOURS = 49; // now and the next 48 hours

const API = 'https://api.open-meteo.com/v1/forecast';
const CACHE_KEY = 'shiphum.weather.v1';
const RAD = Math.PI / 180;

export function gridPoints(g = GRID) {
  const pts = [];
  for (let i = 0; i < g.nlat; i++)
    for (let j = 0; j < g.nlon; j++)
      pts.push([+(g.lat0 + i * g.dlat).toFixed(3), +(g.lon0 + j * g.dlon).toFixed(3)]);
  return pts;
}

export function requestUrl(g = GRID) {
  const pts = gridPoints(g);
  const vars = [
    ...TEMP_HEIGHTS.map((z) => `temperature_${z}m`),
    ...WIND_HEIGHTS.flatMap((z) => [`wind_speed_${z}m`, `wind_direction_${z}m`]),
  ];
  const q = {
    latitude: pts.map((p) => p[0]).join(','),
    longitude: pts.map((p) => p[1]).join(','),
    elevation: pts.map(() => 'nan').join(','), // raw model values, no terrain adjustment
    cell_selection: 'nearest', // the default prefers land cells
    models: 'dmi_seamless',
    hourly: vars.join(','),
    forecast_hours: HOURS,
    wind_speed_unit: 'ms',
    timeformat: 'unixtime',
    timezone: 'UTC',
  };
  return `${API}?${Object.entries(q).map(([k, v]) => `${k}=${v}`).join('&')}`;
}

/** Turn the API answer into arrays indexed [height][hour * points + point]. Wind becomes u (east) and v (north). */
export function decode(json, g = GRID) {
  const pts = Array.isArray(json) ? json : [json];
  const np = g.nlat * g.nlon;
  if (pts.length !== np) throw new Error(`Expected ${np} grid points, got ${pts.length}`);
  const time = pts[0].hourly.time;
  const names = [
    ...TEMP_HEIGHTS.map((z) => `temperature_${z}m`),
    ...WIND_HEIGHTS.flatMap((z) => [`wind_speed_${z}m`, `wind_direction_${z}m`]),
  ];
  // The model run may end before the requested hours do. Keep only complete hours.
  let hours = 0;
  while (hours < time.length && pts.every((p) => names.every((n) => Number.isFinite(p.hourly[n][hours])))) hours++;
  if (hours === 0) throw new Error('The weather data has no complete hours');

  const fill = (f) => {
    const a = new Float32Array(hours * np);
    for (let t = 0; t < hours; t++) for (let p = 0; p < np; p++) a[t * np + p] = f(pts[p].hourly, t);
    return a;
  };
  const wind = (z, trig) => fill((h, t) => -h[`wind_speed_${z}m`][t] * trig(h[`wind_direction_${z}m`][t] * RAD));
  return {
    grid: g,
    time: time.slice(0, hours),
    temp: TEMP_HEIGHTS.map((z) => fill((h, t) => h[`temperature_${z}m`][t])),
    u: WIND_HEIGHTS.map((z) => wind(z, Math.sin)),
    v: WIND_HEIGHTS.map((z) => wind(z, Math.cos)),
  };
}

/** Bilinear weights for a position, or null outside the grid. */
export function weights(g, lat, lon) {
  const y = (lat - g.lat0) / g.dlat;
  const x = (lon - g.lon0) / g.dlon;
  if (!(y >= 0 && x >= 0 && y <= g.nlat - 1 && x <= g.nlon - 1)) return null;
  const i = Math.min(Math.floor(y), g.nlat - 2);
  const j = Math.min(Math.floor(x), g.nlon - 2);
  const fy = y - i;
  const fx = x - j;
  const k = i * g.nlon + j;
  return [
    [k, (1 - fy) * (1 - fx)],
    [k + 1, (1 - fy) * fx],
    [k + g.nlon, fy * (1 - fx)],
    [k + g.nlon + 1, fy * fx],
  ];
}

const mix = (w, a, offset) => w.reduce((s, [k, f]) => s + f * a[offset + k], 0);

export function windAt(wx, hour, heightIndex, lat, lon) {
  const w = weights(wx.grid, lat, lon);
  if (!w) return null;
  const o = hour * wx.grid.nlat * wx.grid.nlon;
  return toWind(mix(w, wx.u[heightIndex], o), mix(w, wx.v[heightIndex], o));
}

/** Temperature and wind at every height above one position. */
export function profileAt(wx, hour, lat, lon) {
  const w = weights(wx.grid, lat, lon);
  if (!w) return null;
  const o = hour * wx.grid.nlat * wx.grid.nlon;
  return {
    temp: TEMP_HEIGHTS.map((z, i) => ({ z, value: mix(w, wx.temp[i], o) })),
    wind: WIND_HEIGHTS.map((z, i) => ({ z, ...toWind(mix(w, wx.u[i], o), mix(w, wx.v[i], o)) })),
  };
}

/** Speed in m/s and the compass direction the wind blows from. */
export function toWind(u, v) {
  return { u, v, speed: Math.hypot(u, v), from: (Math.atan2(-u, -v) / RAD + 360) % 360 };
}

const SHORT = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const LONG = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = (deg, long = false) => (long ? LONG : SHORT)[Math.round(deg / 45) % 8];

/** Warmest level above the 2 m temperature. `gain` above zero means an inversion. */
export function inversion(temp) {
  const top = temp.slice(1).reduce((a, b) => (b.value > a.value ? b : a));
  return { z: top.z, gain: top.value - temp[0].value };
}

export async function loadWeather({ now = Date.now(), store = globalThis.localStorage, fetcher = fetch } = {}) {
  const hourStart = Math.floor(now / 3600e3) * 3600;
  try {
    const cached = JSON.parse(store.getItem(CACHE_KEY));
    if (cached?.[0].hourly.time[0] === hourStart) return decode(cached);
  } catch { /* no usable cache */ }
  const res = await fetcher(requestUrl());
  if (!res.ok) throw new Error(`Weather service answered ${res.status}`);
  const json = await res.json();
  const wx = decode(json);
  try { store.setItem(CACHE_KEY, JSON.stringify(json)); } catch { /* storage full or blocked */ }
  return wx;
}
