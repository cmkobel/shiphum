// Danish postcodes, bundled with the site so a search never leaves the browser.
// Data: [geonames] in REFERENCES.md. Each entry is [postcode, name, lat, lon].

import { number } from './format.js';

const fold = (s) => s.toLowerCase().replaceAll('æ', 'ae').replaceAll('ø', 'oe').replaceAll('å', 'aa').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const toPlace = ([code, name, lat, lon]) => ({ label: `${code} ${name}`, lat, lon });

export function search(list, query, limit = 8) {
  const q = fold(query.trim());
  if (!q) return [];
  const code = q.match(/^\d{1,4}/)?.[0];
  if (code) return list.filter((p) => p[0].startsWith(code)).slice(0, limit).map(toPlace);
  const starts = [];
  const contains = [];
  for (const p of list) {
    const n = fold(p[1]);
    if (n.startsWith(q)) starts.push(p);
    else if (n.includes(q)) contains.push(p);
  }
  return [...starts, ...contains].slice(0, limit).map(toPlace);
}

/** The part of the address after '#': a postcode, or 'lat,lon' for any other point. */
export function toHash(list, place) {
  const p = list.find(([code]) => place.label.startsWith(`${code} `));
  return p && p[2] === place.lat && p[3] === place.lon ? p[0] : `${place.lat},${place.lon}`;
}

/** The place a link points to, or null. */
export function fromHash(list, hash) {
  let text;
  try { text = decodeURIComponent(hash.replace(/^#/, '')).trim(); } catch { return null; }
  const p = list.find(([code]) => code === text);
  if (p) return toPlace(p);
  const [, lat, lon] = text.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/) ?? [];
  return lat && Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? pointPlace(list, +lat, +lon) : null;
}

/** Any point on the map, named after the closest postcode. */
export function pointPlace(list, lat, lon) {
  const n = nearest(list, lat, lon);
  return { label: n && n.km < 15 ? `Nær ${n.label}` : `${number(lat, 2)}° N, ${number(lon, 2)}° Ø`, lat, lon };
}

/** Closest postcode to a clicked point, with its distance in km. */
export function nearest(list, lat, lon) {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  let best = null;
  for (const p of list) {
    const km = Math.hypot((p[3] - lon) * kx, (p[2] - lat) * 111.2);
    if (!best || km < best.km) best = { ...toPlace(p), km };
  }
  return best;
}
