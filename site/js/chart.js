// The forecast above the time slider: level at 63 Hz over time, with the hearing threshold.

const NS = 'http://www.w3.org/2000/svg';
const THUMB = 8; // half the slider's handle, so that both share one time axis

/** points: { hour, low, middle, high }. */
export function drawForecast(svg, points, hearing, last, now) {
  const w = svg.clientWidth, h = svg.clientHeight;
  svg.replaceChildren();
  if (!w || !points.length) return;
  const top = Math.max(60, ...points.map((p) => p.high + 4));
  const x = (hour) => THUMB + (hour / last) * (w - 2 * THUMB);
  const y = (dB) => 2 + (1 - Math.min(Math.max(dB, 0), top) / top) * (h - 4);
  const add = (name, attributes, text) => {
    const e = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
    if (text) e.textContent = text;
    svg.append(e);
  };
  const line = (key, list = points) => list.map((p) => `${x(p.hour).toFixed(1)},${y(p[key]).toFixed(1)}`);
  add('path', { class: 'range', d: `M${line('high').join('L')}L${line('low', [...points].reverse()).join('L')}Z` });
  add('line', { class: 'hearing', x1: THUMB, x2: w - THUMB, y1: y(hearing), y2: y(hearing) });
  add('path', { class: 'middle', d: `M${line('middle').join('L')}` });
  add('line', { class: 'now', x1: x(now), x2: x(now), y1: 0, y2: h });
  // Write on the side of the threshold where the curve is not.
  const above = points.filter((p) => p.hour > last / 2 && p.middle > hearing).length > points.length / 4;
  add('text', { x: w - THUMB, y: y(hearing) + (above ? 14 : -5), 'text-anchor': 'end' }, `audible above ${Math.round(hearing)} dB`);
}
