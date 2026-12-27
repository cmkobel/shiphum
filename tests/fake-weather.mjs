import * as W from '../site/js/weather.js';

/** An API answer with weather given by functions of latitude, longitude, height and hour. */
export function fake({ hours = 3, temp = () => 5, speed = () => 10, from = () => 270, t0 = 1798401600 } = {}) {
  return W.gridPoints().map(([lat, lon]) => {
    const row = (f, z) => Array.from({ length: hours }, (_, t) => f(lat, lon, z, t));
    const hourly = { time: Array.from({ length: hours }, (_, t) => t0 + 3600 * t) };
    for (const z of W.TEMP_HEIGHTS) hourly[`temperature_${z}m`] = row(temp, z);
    for (const z of W.WIND_HEIGHTS) { hourly[`wind_speed_${z}m`] = row(speed, z); hourly[`wind_direction_${z}m`] = row(from, z); }
    return { hourly };
  });
}
