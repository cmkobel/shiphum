// Charts drawn as SVG: the forecast above the time slider, and the weather by height.

import { number } from './format.js';

const THUMB = 8; // half the slider's handle, so that both share one time axis

/** Empty the drawing and return a function that adds shapes to it. */
function pen(svg) {
  svg.replaceChildren();
  return (name, attributes, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
    if (text) e.textContent = text;
    svg.append(e);
  };
}
const path = (points) => `M${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}`;

/**
 * Level at 63 Hz over time, with the hearing threshold. points: { hour, low, middle, high }, from the left.
 * `pending` shades the hours after them that are still being calculated.
 */
export function drawForecast(svg, points, { hearing, last, now, pending }) {
  const w = svg.clientWidth, h = svg.clientHeight, add = pen(svg);
  if (!w) return;
  const top = Math.max(70, ...points.map((p) => p.high + 4));
  const x = (hour) => THUMB + (hour / last) * (w - 2 * THUMB);
  const y = (dB) => 2 + (1 - Math.min(Math.max(dB, 0), top) / top) * (h - 4);
  const line = (key) => points.map((p) => [x(p.hour), y(p[key])]);
  if (pending) {
    const from = x(points.at(-1)?.hour ?? 0);
    add('rect', { class: 'pending', x: from, y: 0, width: w - THUMB - from, height: h });
    if (w - THUMB - from > 80) add('text', { x: (from + w - THUMB) / 2, y: h - 10, 'text-anchor': 'middle' }, 'Beregner…');
  }
  if (points.length) add('path', { class: 'range', d: `${path([...line('high'), ...line('low').reverse()])}Z` });
  add('line', { class: 'hearing', x1: THUMB, x2: w - THUMB, y1: y(hearing), y2: y(hearing) });
  if (points.length) add('path', { class: 'middle', d: path(line('middle')) });
  add('line', { class: 'now', x1: x(now), x2: x(now), y1: 0, y2: h });
}

/** Temperature and wind by height, side by side on one height axis. temp: { z, value }, wind: { z, speed, from, name }. */
export function drawProfile(svg, temp, wind) {
  const add = pen(svg), [W, H] = [290, 206], [top, bottom] = [36, 192];
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const y = (z) => bottom - (z / 250) * (bottom - top);
  add('text', { class: 'title', x: 66, y: 13 }, 'Luft, °C');
  add('text', { class: 'title', x: 172, y: 13 }, 'Vind, m/s');
  for (const z of [0, 50, 100, 150, 250]) {
    add('line', { class: z ? 'grid' : 'ground', x1: 52, x2: W, y1: y(z), y2: y(z) });
    add('text', { class: 'soft', x: 45, y: y(z) + 4, 'text-anchor': 'end' }, z ? `${z} m` : 'Jorden');
  }
  const curve = (points, label) => {
    // Clear the grid line between a dot and its number, where it would look like a minus sign.
    for (const [x, py] of points) add('rect', { class: 'gap', x, y: py - 7, width: 14, height: 14 });
    add('path', { class: 'line', d: path(points) });
    points.forEach(([x, py], i) => {
      add('circle', { cx: x, cy: py, r: 4 });
      add('text', { x: x + 9, y: py + 4 }, label(i));
    });
  };
  // At least 4 degrees wide, so that a small difference does not look like a large one.
  const values = temp.map((t) => t.value), mid = (Math.min(...values) + Math.max(...values)) / 2;
  const span = Math.max(4, Math.max(...values) - Math.min(...values));
  curve(temp.map((t) => [96 + ((t.value - mid) / span) * 56, y(t.z)]), (i) => number(temp[i].value, 1));
  const fastest = Math.max(10, ...wind.map((s) => s.speed));
  curve(wind.map((s) => [176 + (s.speed / fastest) * 46, y(s.z)]), (i) => wind[i].speed.toFixed(0));
  for (const s of wind) { // arrows point the way the wind blows
    add('path', { class: 'arrow', d: 'M0 6V-6M-4 -2L0 -6L4 -2', transform: `translate(256 ${y(s.z)}) rotate(${((s.from + 180) % 360).toFixed(0)})` });
    add('text', { class: 'soft', x: 268, y: y(s.z) + 4 }, s.name);
  }
}
