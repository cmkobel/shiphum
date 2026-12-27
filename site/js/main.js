import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';
import { WIND_HEIGHTS, compass, inversion, loadWeather, profileAt, windAt } from './weather.js';
import { nearest, search } from './places.js';
import { BANDS, RANGE, destination, isShadow, levels, margin, offset, pathWeather, paths } from './noise.js';
import { calculate } from './pool.js';

const $ = (id) => document.getElementById(id);
const PLACE_KEY = 'shiphum.place';
const DENMARK = [[7.7, 54.45], [15.3, 57.85]];
const ARROW_SPACING = 110; // screen pixels
const WIND_ICON = 'shiphum-wind'; // the map style has its own icon named "arrow"
const dark = matchMedia('(prefers-color-scheme: dark)');

const CLASSES = [[20, '--n4'], [10, '--n3'], [0, '--n2'], [-10, '--n1']]; // dB above hearing, loudest first
const PIXELS = 640; // width of the noise picture
const PLACE_ZOOM = innerWidth < 760 ? 6.6 : 7.4; // keeps the test ship in view from Aarhus

const state = {
  wx: null, hour: 0, height: 0, wind: true, sea: false, place: readPlace(),
  noise: true, mode: 'heard', indoors: false,
  ship: { lat: 56.08, lon: 11.13 }, // busy part of the main lane through Kattegat [dma-ais]
  table: null, // finished noise map: { rows, centre, heard, hour }
};
let postcodes = [];

function readPlace() {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE_KEY));
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && typeof p.label === 'string' ? p : null;
  } catch { return null; }
}

// ---------- map ----------

const styleUrl = () => `https://tiles.openfreemap.org/styles/${dark.matches ? 'fiord' : 'positron'}`;
const map = new maplibregl.Map({
  container: 'map', style: styleUrl(), bounds: DENMARK, fitBoundsOptions: { padding: 20 },
  minZoom: 4, maxZoom: 15, dragRotate: false, pitchWithRotate: false, touchPitch: false,
  attributionControl: { compact: false, customAttribution: 'Weather: DMI via <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0)' },
});
map.touchZoomRotate.disableRotation();
map.keyboard.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl(), 'top-left');
if (state.place) map.jumpTo({ center: [state.place.lon, state.place.lat], zoom: PLACE_ZOOM });

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const marker = new maplibregl.Marker({ color: '#d0502a' });

/** Arrow image pointing north, drawn in the text colour with a halo so it reads on land and sea. */
function arrowImage() {
  const s = 96, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  for (const [w, colour] of [[13, css('--panel')], [6, css('--ink')]]) {
    g.lineWidth = w; g.strokeStyle = colour;
    g.beginPath(); g.moveTo(48, 84); g.lineTo(48, 12); g.moveTo(32, 30); g.lineTo(48, 12); g.lineTo(64, 30); g.stroke();
  }
  return g.getImageData(0, 0, s, s);
}

/** Arrows on an even screen spacing, anchored to the map so that they stay put while panning. */
function windFeatures() {
  if (!state.wx) return [];
  const M = maplibregl.MercatorCoordinate;
  const step = ARROW_SPACING / (512 * 2 ** Math.round(map.getZoom()));
  const b = map.getBounds();
  const nw = M.fromLngLat(b.getNorthWest()), se = M.fromLngLat(b.getSouthEast());
  const out = [];
  for (let y = Math.ceil(nw.y / step) * step; y < se.y; y += step)
    for (let x = Math.ceil(nw.x / step) * step; x < se.x; x += step) {
      const p = new M(x, y).toLngLat();
      const w = windAt(state.wx, state.hour, state.height, p.lat, p.lng);
      if (w) out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { speed: w.speed, to: (w.from + 180) % 360, from: w.from } });
    }
  return out;
}

function drawWind() {
  map.getSource('wind')?.setData({ type: 'FeatureCollection', features: state.wind ? windFeatures() : [] });
}

map.on('style.load', () => { // also runs after a light/dark switch
  const labels = map.getStyle().layers.find((l) => l.type === 'symbol')?.id; // keep names on top
  map.addSource('sea', { type: 'raster', tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'], tileSize: 256, minzoom: 8, maxzoom: 17, attribution: '© <a href="https://www.openseamap.org/">OpenSeaMap</a>' });
  map.addLayer({ id: 'sea', type: 'raster', source: 'sea', layout: { visibility: state.sea ? 'visible' : 'none' } }, labels);
  if (map.hasImage(WIND_ICON)) map.removeImage(WIND_ICON); // redraw in the new colours
  map.addImage(WIND_ICON, arrowImage(), { pixelRatio: 2 });
  map.addSource('wind', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'wind', type: 'symbol', source: 'wind',
    layout: {
      'icon-image': WIND_ICON, 'icon-rotate': ['get', 'to'], 'icon-rotation-alignment': 'map',
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['get', 'speed'], 0, 0.25, 20, 0.95],
    },
    paint: { 'icon-opacity': 0.75 },
  }, labels);
  const water = map.getStyle().layers.find((l) => l['source-layer'] === 'water' && l.type === 'fill');
  if (water) map.addLayer({ id: 'coast', type: 'line', source: water.source, 'source-layer': 'water', ...(water.filter && { filter: water.filter }), paint: { 'line-color': css('--soft'), 'line-width': 1, 'line-opacity': 0.7 } }, 'wind'); // the coast must show through the noise colours
  drawWind();
  drawNoise();
});
map.on('moveend', drawWind);
dark.addEventListener('change', () => { drawn = null; map.setStyle(styleUrl()); });

const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
map.on('mousemove', 'wind', (e) => {
  const f = e.features[0], { speed, from } = f.properties;
  popup.setLngLat(f.geometry.coordinates).setText(`${speed.toFixed(0)} m/s from ${compass(from)}`).addTo(map);
});
map.on('mouseleave', 'wind', () => popup.remove());
map.on('click', (e) => {
  const { lat, lng } = e.lngLat;
  const n = postcodes.length ? nearest(postcodes, lat, lng) : null;
  setPlace({ label: n && n.km < 15 ? `Near ${n.label}` : `${lat.toFixed(2)}° N, ${lng.toFixed(2)}° E`, lat: +lat.toFixed(3), lon: +lng.toFixed(3) });
});

// ---------- noise ----------

const shipElement = document.createElement('div');
shipElement.className = 'ship';
shipElement.tabIndex = 0;
shipElement.setAttribute('role', 'button');
shipElement.setAttribute('aria-label', 'Test ship. Drag it, or move it with the arrow keys.');
shipElement.title = 'Test ship: drag it';
shipElement.innerHTML = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle class="hull" cx="17" cy="17" r="15.5"/><path d="M8 18h18l-3 6H11zM12 18v-5h7v5M15 13V9h3v4"/></svg>';
const ship = new maplibregl.Marker({ element: shipElement, draggable: true }).setLngLat([state.ship.lon, state.ship.lat]).addTo(map);
shipElement.addEventListener('click', (e) => e.stopPropagation()); // a click on the ship must not move the area
ship.on('dragend', () => { const { lat, lng } = ship.getLngLat(); moveShip({ lat, lon: lng }); });
shipElement.addEventListener('keydown', (e) => {
  const bearing = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: 270 }[e.key];
  if (bearing === undefined) return;
  e.preventDefault(); e.stopPropagation();
  moveShip(destination(state.ship, bearing, 2));
});
function moveShip(to) {
  state.ship = to;
  ship.setLngLat([to.lon, to.lat]);
  updateNoise();
}

/** What the current choices need: a map around the listener, or around the ship. */
function wanted() {
  const heard = state.mode === 'heard' && !!state.place;
  const { lat, lon } = heard ? state.place : state.ship;
  return { heard, centre: { lat, lon }, hour: state.hour };
}
const keyOf = ({ heard, centre, hour }) => `${heard} ${centre.lat} ${centre.lon} ${hour}`;
const finished = new Map(); // recent tables, so that moving the slider back is instant
let timer = 0;

function updateNoise() {
  if (!state.wx) return;
  clearTimeout(timer);
  const want = wanted(), key = keyOf(want);
  const show = (rows) => { state.table = { ...want, rows }; $('progress').textContent = ''; drawNoise(); render(); };
  if (finished.has(key)) { show(finished.get(key)); return; }
  $('progress').textContent = 'Calculating…';
  drawNoise(); render();
  timer = setTimeout(async () => {
    try {
      const rows = await calculate(paths(state.wx, want.hour, want.centre, want.heard), want.heard);
      finished.set(key, rows);
      if (finished.size > 60) finished.delete(finished.keys().next().value);
      if (keyOf(wanted()) === key) show(rows);
    } catch (err) {
      console.error(err);
      $('progress').textContent = 'The noise map could not be calculated in this browser.';
    }
  }, 120);
}
const isCurrent = () => state.table && keyOf(state.table) === keyOf(wanted());

/** Colour every pixel by how far the average ship is above or below the hearing threshold. */
function noisePicture({ rows, centre }) {
  const M = maplibregl.MercatorCoordinate;
  const mercator = (bearing) => { const p = destination(centre, bearing, RANGE); return M.fromLngLat([p.lon, p.lat]); };
  const x0 = mercator(270).x, x1 = mercator(90).x, y0 = mercator(0).y, y1 = mercator(180).y;
  const c = document.createElement('canvas');
  c.width = c.height = PIXELS;
  const g = c.getContext('2d'), image = g.createImageData(PIXELS, PIXELS);
  const colours = CLASSES.map(([from, name]) => [from, [1, 3, 5].map((k) => parseInt(css(name).slice(k, k + 2), 16)).concat(255)]);
  for (let j = 0; j < PIXELS; j++)
    for (let i = 0; i < PIXELS; i++) {
      const p = new M(x0 + ((i + 0.5) / PIXELS) * (x1 - x0), y0 + ((j + 0.5) / PIXELS) * (y1 - y0)).toLngLat();
      const { km, bearing } = offset(centre, { lat: p.lat, lon: p.lng });
      if (km > RANGE) continue;
      const m = margin(rows, km, bearing, state.indoors);
      const colour = colours.find(([from]) => m >= from)?.[1];
      if (colour) image.data.set(colour, (j * PIXELS + i) * 4);
    }
  g.putImageData(image, 0, 0);
  const nw = new M(x0, y0).toLngLat(), se = new M(x1, y1).toLngLat();
  return { url: c.toDataURL(), coordinates: [[nw.lng, nw.lat], [se.lng, nw.lat], [se.lng, se.lat], [nw.lng, se.lat]] };
}

let drawn = null;
function drawNoise() {
  if (!map.getLayer('wind')) return; // the map style is still loading
  const visible = state.noise && !!state.table;
  if (visible) {
    const look = `${keyOf(state.table)} ${state.indoors} ${dark.matches}`;
    const source = map.getSource('noise');
    if (!source || drawn !== look) {
      const picture = noisePicture(state.table);
      if (source) source.updateImage(picture);
      else {
        map.addSource('noise', { type: 'image', ...picture });
        map.addLayer({ id: 'noise', type: 'raster', source: 'noise', paint: { 'raster-fade-duration': 0 } }, map.getLayer('coast') ? 'coast' : 'wind');
      }
      drawn = look;
    }
    map.setPaintProperty('noise', 'raster-opacity', isCurrent() ? 0.7 : 0.25); // fade the old picture while calculating
  }
  if (map.getLayer('noise')) map.setLayoutProperty('noise', 'visibility', visible ? 'visible' : 'none');
}

const dB = (x) => String(Math.round(x)).replace('-', '−');

/** The answer for the chosen area, as text and numbers. */
function renderNoise() {
  const { place, table, indoors } = state;
  $('mode-hint').textContent = state.mode === 'ship' ? 'Colours show how well the test ship is heard at each point. Drag the ship to move it.'
    : place ? 'Colours show where a ship would have to be for you to hear it. Drag the test ship to try a position.'
      : 'Choose your area to see which ships you would hear. Until then the map shows the noise around the test ship.';
  $('noise').hidden = !place || !table;
  if ($('noise').hidden) return;
  $('noise').style.opacity = isCurrent() ? '' : 0.45;
  if (!isCurrent()) return;

  const { km, bearing } = offset(table.centre, table.heard ? state.ship : place);
  const from = offset(place, state.ship);
  const far = km > RANGE;
  $('bands').hidden = $('caveat').hidden = far;
  if (far) {
    $('verdict').textContent = 'The test ship is too far away';
    $('ship-text').textContent = `It is ${from.km.toFixed(0)} km from your area. The model reaches ${RANGE} km. Drag the ship closer.`;
    return;
  }
  const bands = levels(table.rows, km, bearing, indoors);
  const best = (shift) => Math.max(...bands.map((b, i) => b.margin + (shift ? BANDS[i][shift] : 0)));
  const where = indoors ? 'indoors' : 'outdoors';
  $('verdict').textContent = best('quiet') >= 0 ? `Even a quiet ship there would be audible ${where}`
    : best() >= 0 ? `An average ship there would be audible ${where}`
      : best('loud') >= 0 ? `Only a loud ship there would be audible ${where}` : `A ship there would be too quiet to hear ${where}`;
  const wind = pathWeather(state.wx, state.hour, place, from.bearing, true)[0].along[2]; // at 100 m, ship to listener
  $('ship-text').textContent = `The test ship is ${from.km.toFixed(0)} km to the ${compass(from.bearing, true)}. ${
    wind > 1 ? 'The wind helps carry its sound towards you.' : wind < -1 ? 'The wind is against its sound.' : 'The wind blows across the path or is weak.'}`;
  $('levels').innerHTML = bands.map((b) => `<tr><th scope="row">${b.hz} Hz</th><td>${dB(b.level)}</td><td>${dB(b.low)} to ${dB(b.high)}</td><td>${dB(b.hearing)}</td></tr>`).join('');
  const loudest = bands.reduce((m, b, i) => (b.margin > bands[m].margin ? i : m), 0);
  $('caveat').textContent = isShadow(table.rows, loudest, km, bearing)
    ? 'Rough estimate: against the wind, turbulence decides how much sound gets through, and that is poorly known.'
    : '“All ships” runs from the quietest to the loudest of 288 measured ships. “Hearing” is the average threshold; people differ by about 5 dB.';
}

// ---------- place ----------

function setPlace(place, fly = false) {
  state.place = place;
  try { localStorage.setItem(PLACE_KEY, JSON.stringify(place)); } catch { /* storage blocked: keep it for this visit */ }
  if (fly) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    map[still ? 'jumpTo' : 'flyTo']({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), PLACE_ZOOM) });
  }
  render();
  updateNoise();
}

const q = $('q'), hits = $('hits');
let found = [], active = -1;

function showHits() {
  found = search(postcodes, q.value);
  active = found.length ? 0 : -1;
  const open = q.value.trim() !== '';
  hits.replaceChildren(...found.map((p, i) => {
    const li = document.createElement('li');
    li.id = `hit-${i}`; li.role = 'option'; li.textContent = p.label;
    li.addEventListener('pointerdown', (e) => { e.preventDefault(); choose(i); q.blur(); });
    return li;
  }));
  if (open && !found.length) {
    const li = document.createElement('li');
    li.className = 'none'; li.textContent = 'No Danish postcode or town matches';
    hits.append(li);
  }
  hits.hidden = !open;
  q.setAttribute('aria-expanded', String(open));
  mark();
}
function mark() {
  [...hits.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
  if (active >= 0 && !hits.hidden) q.setAttribute('aria-activedescendant', `hit-${active}`);
  else q.removeAttribute('aria-activedescendant');
}
function closeHits() { hits.hidden = true; q.setAttribute('aria-expanded', 'false'); mark(); }
function choose(i) {
  if (!found[i]) return;
  setPlace(found[i], true);
  q.value = found[i].label;
  closeHits();
}
q.addEventListener('input', showHits);
q.addEventListener('focus', () => q.select());
q.addEventListener('blur', () => { closeHits(); q.value = state.place?.label ?? ''; });
q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { if (hits.hidden) showHits(); choose(active); }
  else if (e.key === 'Escape') closeHits();
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && found.length && !hits.hidden) {
    e.preventDefault();
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
    mark();
  }
});

// ---------- readout ----------

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const signed = (x) => x.toFixed(1).replace(/^-0\.0$/, '0.0').replace('-', '−');
const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14V2M4 6l4-4 4 4"/></svg>';

function render() {
  const { wx, place, hour } = state;
  if (place) marker.setLngLat([place.lon, place.lat]).addTo(map); else marker.remove();
  if (document.activeElement !== q) q.value = place?.label ?? '';
  renderNoise();
  if (!wx) return;

  $('when').textContent = clock.format(wx.time[hour] * 1000).replace(',', '');
  const p = place && profileAt(wx, hour, place.lat, place.lon);
  $('readout').hidden = !p;
  $('status').hidden = !!p;
  if (!p) {
    $('status').textContent = place ? 'That point is outside the weather map. Pick somewhere in or near Denmark.' : 'Choose your area to see the weather there.';
    return;
  }
  const ground = p.wind[0], inv = inversion(p.temp), top = p.temp.at(-1);
  $('headline').textContent = ground.speed < 0.5 ? 'Calm near the ground' : `Wind from the ${compass(ground.from, true)}, ${ground.speed.toFixed(0)} m/s`;
  $('layers').textContent = inv.gain >= 0.5
    ? `Warmer air lies above: ${inv.gain.toFixed(1)} °C warmer at ${inv.z} m than near the ground.`
    : `No warm layer above. The air at ${top.z} m is ${Math.abs(top.value - p.temp[0].value).toFixed(1)} °C ${top.value <= p.temp[0].value ? 'colder' : 'warmer'} than near the ground.`;
  $('profile').innerHTML = WIND_HEIGHTS.map((z, i) => {
    const w = p.wind[i], t = p.temp[i];
    return `<tr><th scope="row">${i ? `${z} m` : 'Near ground'}</th><td>${signed(t.value)} °C</td><td>${ARROW.replace('<svg', `<svg style="transform:rotate(${((w.from + 180) % 360).toFixed(0)}deg)"`)}${w.speed.toFixed(0)} m/s<span class="dir">${compass(w.from)}</span></td></tr>`;
  }).reverse().join('');
}

// ---------- controls ----------

$('t').addEventListener('input', (e) => { state.hour = +e.target.value; $('t').setAttribute('aria-valuetext', clock.format(state.wx.time[state.hour] * 1000)); render(); drawWind(); updateNoise(); });
$('show-noise').addEventListener('change', (e) => { state.noise = e.target.checked; $('modes').disabled = !state.noise; drawNoise(); });
$('modes').addEventListener('change', (e) => { state.mode = e.target.value; updateNoise(); });
$('where').addEventListener('change', (e) => { state.indoors = e.target.value === 'in'; drawNoise(); render(); });
$('show-wind').addEventListener('change', (e) => { state.wind = e.target.checked; $('heights').disabled = !state.wind; popup.remove(); drawWind(); });
$('heights').addEventListener('change', (e) => { state.height = +e.target.value; drawWind(); });
$('show-sea').addEventListener('change', (e) => {
  state.sea = e.target.checked;
  if (map.getLayer('sea')) map.setLayoutProperty('sea', 'visibility', state.sea ? 'visible' : 'none');
});

async function start() {
  $('retry').hidden = true; $('status').hidden = false; $('status').textContent = 'Loading the weather…';
  try {
    state.wx = await loadWeather();
    const last = state.wx.time.length - 1;
    state.hour = Math.min(state.hour, last);
    Object.assign($('t'), { max: last, value: state.hour, disabled: false });
    $('end').textContent = `+${last} h`;
    render(); drawWind(); updateNoise();
  } catch (err) {
    console.error(err);
    $('status').textContent = 'The weather could not be loaded. Check your connection and try again.';
    $('retry').hidden = false;
  }
}
$('retry').addEventListener('click', start);

render();
start();
postcodes = await fetch('data/postcodes.json').then((r) => r.json());
if (document.activeElement === q && q.value && q.value !== state.place?.label) showHits();
