import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';
import { WIND_HEIGHTS, compass, inversion, loadWeather, profileAt, windAt } from './weather.js';
import { nearest, search } from './places.js';

const $ = (id) => document.getElementById(id);
const PLACE_KEY = 'shiphum.place';
const DENMARK = [[7.7, 54.45], [15.3, 57.85]];
const ARROW_SPACING = 110; // screen pixels
const WIND_ICON = 'shiphum-wind'; // the map style has its own icon named "arrow"
const dark = matchMedia('(prefers-color-scheme: dark)');

const state = { wx: null, hour: 0, height: 0, wind: true, sea: false, place: readPlace() };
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
if (state.place) map.jumpTo({ center: [state.place.lon, state.place.lat], zoom: 8.5 });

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
  drawWind();
});
map.on('moveend', drawWind);
dark.addEventListener('change', () => map.setStyle(styleUrl()));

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

// ---------- place ----------

function setPlace(place, fly = false) {
  state.place = place;
  try { localStorage.setItem(PLACE_KEY, JSON.stringify(place)); } catch { /* storage blocked: keep it for this visit */ }
  if (fly) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    map[still ? 'jumpTo' : 'flyTo']({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), 8.5) });
  }
  render();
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

$('t').addEventListener('input', (e) => { state.hour = +e.target.value; $('t').setAttribute('aria-valuetext', clock.format(state.wx.time[state.hour] * 1000)); render(); drawWind(); });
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
    render(); drawWind();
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
