// Danish postcodes, bundled with the site so a search never leaves the browser.
// Data: [geonames] in REFERENCES.md. Each entry is [postcode, name, lat, lon].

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
