import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';
import { GRID, WIND_HEIGHTS, compass, inversion, loadWeather, profileAt, weights, windAt } from './weather.js';
import { number } from './format.js';
import { fromHash, pointPlace, search, toHash } from './places.js';
import { BANDS, RANGE, covers, destination, fan, isShadow, levels, margin, offset, pathConditions, paths } from './noise.js';
import { combine, decodeTraffic, drawMoments, nearby, reaches } from './traffic.js';
import { calculate } from './pool.js';
import { noisePicture, trafficPicture } from './pictures.js';
import { drawForecast, drawProfile } from './chart.js';

const $ = (id) => document.getElementById(id);
const PLACE_KEY = 'shiphum.place';
const DENMARK = [[7.7, 54.45], [15.3, 57.85]];
const ARROW_SPACING = 110; // screen pixels
const WIND_ICON = 'shiphum-wind'; // the map style has its own icon named "arrow"
const dark = matchMedia('(prefers-color-scheme: dark)');

const CLASSES = [[20, '--n4'], [10, '--n3'], [0, '--n2'], [-10, '--n1']]; // dB above hearing, loudest first
const TRAFFIC = [[0.1, '--t4'], [0.03, '--t3'], [0.01, '--t2'], [0.003, '--t1']]; // ships per cell at any moment
const FORECAST = { every: 3, directions: 24, band: 1 }; // hours, and 63 Hz only, to keep it quick
const PLACE_ZOOM = innerWidth < 760 ? 6.6 : 7.4;

const state = {
  wx: null, hour: 0, height: 0, wind: true, sea: false, place: null,
  noise: true, traffic: true, mode: 'heard', indoors: false, soil: 'soft',
  ship: null, // the test ship, from the first time the visitor asks for it
};
let postcodes = [];
let land = null, shipTraffic = null; // loaded with the weather

function readPlace() {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE_KEY));
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && typeof p.label === 'string' ? p : null;
  } catch { return null; }
}

/** The chosen area, or null where there is no weather or traffic data. Everything about sound must use this, not state.place. */
const area = () => (state.place && weights(GRID, state.place.lat, state.place.lon) ? state.place : null);

// ---------- map ----------

const styleUrl = () => `https://tiles.openfreemap.org/styles/${dark.matches ? 'fiord' : 'positron'}`;
const map = new maplibregl.Map({
  container: 'map', style: styleUrl(), bounds: DENMARK, fitBoundsOptions: { padding: 20 },
  locale: { 'Map.Title': 'Kort', 'Marker.Title': 'Dit område', 'NavigationControl.ZoomIn': 'Zoom ind', 'NavigationControl.ZoomOut': 'Zoom ud', 'AttributionControl.ToggleAttribution': 'Vis eller skjul kilder' },
  minZoom: 4, maxZoom: 15, dragRotate: false, pitchWithRotate: false, touchPitch: false,
  attributionControl: { compact: false, customAttribution: 'Vejr: DMI via <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0)' },
});
map.touchZoomRotate.disableRotation();
map.keyboard.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ maxWidth: innerWidth < 760 ? 70 : 100 }), 'top-left');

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
  for (const { id, layout } of map.getStyle().layers) // the style shows English place names
    if (JSON.stringify(layout?.['text-field'] ?? '').includes('name_en')) map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:da'], ['get', 'name:latin'], ['get', 'name']]);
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
  drawTraffic();
});
map.on('moveend', drawWind);
dark.addEventListener('change', () => { drawn = { look: '' }; map.setStyle(styleUrl()); });

const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
map.on('mousemove', 'wind', (e) => {
  const f = e.features[0], { speed, from } = f.properties;
  popup.setLngLat(f.geometry.coordinates).setText(`${speed.toFixed(0)} m/s fra ${compass(from)}`).addTo(map);
});
map.on('mouseleave', 'wind', () => popup.remove());
map.on('click', (e) => {
  const { lat, lng } = e.lngLat;
  setPlace(pointPlace(postcodes, +lat.toFixed(3), +lng.toFixed(3)));
});

// ---------- noise ----------

const shipElement = document.createElement('div');
shipElement.className = 'ship';
shipElement.tabIndex = 0;
shipElement.setAttribute('role', 'button');
shipElement.setAttribute('aria-label', 'Testskib. Træk i det, eller flyt det med piletasterne.');
shipElement.title = 'Træk i skibet for at flytte det';
shipElement.innerHTML = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle class="hull" cx="17" cy="17" r="15.5"/><path d="M8 18h18l-3 6H11zM12 18v-5h7v5M15 13V9h3v4"/></svg>';
const ship = new maplibregl.Marker({ element: shipElement, draggable: true });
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
  showShip();
  updateNoise();
}
/** The ship is only on the map in its own view, so that nobody takes it for a real one. */
function showShip() {
  if (state.mode === 'ship' && state.noise && state.ship) ship.setLngLat([state.ship.lon, state.ship.lat]).addTo(map); else ship.remove();
}
/** Put the ship at the busiest spot within reach of the area. Only on request: it never moves while the visitor watches. */
function bringShip() {
  if (!shipTraffic) return; // called again when the traffic is loaded
  const place = area(), near = place ? trafficHere().cells : shipTraffic.cells;
  const spot = near.length ? near.reduce((a, b) => (b.ships > a.ships ? b : a)) : nearby(shipTraffic.cells, place, Infinity).reduce((a, b) => (b.km < a.km ? b : a));
  const points = [spot, ...(place ? [place] : [])], view = map.getBounds();
  if (!points.every((p) => view.contains([p.lon, p.lat]))) {
    const box = points.reduce((b, p) => b.extend([p.lon, p.lat]), new maplibregl.LngLatBounds());
    map.fitBounds(box, { padding: 60, maxZoom: PLACE_ZOOM, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches });
  }
  moveShip({ lat: spot.lat, lon: spot.lon });
}
const outOfReach = () => !!area() && !!state.ship && offset(area(), state.ship).km > RANGE;

// Tables of sound loss. One around the area answers everything about the area; one around the ship is only for the map.
// There is nothing to calculate before the visitor has chosen an area or asked for the ship.
const areaRequest = () => area() && { heard: true, centre: { lat: area().lat, lon: area().lon }, hour: state.hour };
const shipRequest = () => state.ship && { heard: false, centre: state.ship, hour: state.hour };
const mapRequest = () => (state.mode === 'ship' ? shipRequest() : areaRequest());
const keyOf = ({ heard, centre, hour }) => `${heard} ${centre.lat} ${centre.lon} ${hour} ${state.soil}`;
const finished = new Map(); // recent tables, so that moving the slider back is instant
const tableOf = (request) => request && finished.get(keyOf(request));
const running = {}; // what each slot is working on: { key, rows, done, total, begun }, with directions finished and in all
let unable = false; // set when this browser cannot run the calculation
let slow = false; // set when a table takes long: then the forecast goes before the hours next to the chosen one
let timer = 0, direction = 1; // the way the slider was last moved

function updateNoise() {
  if (!state.wx) return;
  clearTimeout(timer);
  // Each slot always holds the same kind of table. Otherwise a new view could replace a table that is still needed.
  const requests = { map: state.mode === 'ship' ? shipRequest() : null, area: areaRequest() };
  const missing = Object.entries(requests).filter(([, request]) => request && !tableOf(request));
  drawNoise(); render();
  // A table that is already on its way is left to finish.
  const start = missing.filter(([, request]) => !Object.values(running).some((run) => run.key === keyOf(request)));
  if (start.length) timer = setTimeout(() => start.forEach(([slot, request]) => compute(slot, request)), 120);
  if (!missing.length) lookAhead();
  showProgress();
}

/** Calculate the hours next to the chosen one in advance, one table at a time, so that the slider responds at once. */
function lookAhead() {
  if (slow && area() && !forecasts.has(forecast.key)) return; // called again when the forecast is ready
  for (const hour of [state.hour + direction, state.hour - direction]) {
    if (hour < 0 || hour >= state.wx.time.length) continue;
    for (const request of [mapRequest(), areaRequest()]) {
      if (!request || tableOf({ ...request, hour })) continue;
      if (running.ahead?.key !== keyOf({ ...request, hour })) compute('ahead', { ...request, hour });
      return;
    }
  }
}

async function compute(slot, request) {
  if (unable) return;
  const key = keyOf(request), all = paths(state.wx, land, request.hour, request.centre, request.heard, { soil: state.soil });
  const order = fan(all);
  const rows = new Array(all.length), run = running[slot] = { key, rows, done: 0, total: all.length, begun: performance.now() };
  showProgress();
  try {
    await calculate(slot, order.map((d) => all[d]), request.heard, undefined, (index, row) => {
      rows[order[index]] = row;
      run.done++;
      showProgress();
      showPart();
    });
    finished.set(key, rows);
    delete running[slot];
    if (slot !== 'ahead') slow = performance.now() - run.begun > 2500;
    if (finished.size > 80) finished.delete(finished.keys().next().value);
    if (request.hour === state.hour) { drawNoise(); render(); }
    showProgress();
    if (isReady()) lookAhead();
  } catch (err) {
    unable = true;
    console.error(err);
    renderForecast();
    say('Din browser kan ikke beregne skibslyden. Kortet og vejret virker stadig. Prøv den nyeste udgave af Firefox, Chrome eller Safari.');
  }
}

/** The directions finished so far, if the calculation has taken a while. A quick one goes straight to the full picture. */
const partOf = (request) => request && Object.values(running).find((run) => run.key === keyOf(request) && performance.now() - run.begun > 700);
let nextPart = 0;
function showPart() {
  const begun = performance.now();
  if (begun < nextPart || !(partOf(mapRequest()) || partOf(areaRequest()))) return;
  drawNoise(); renderNoise();
  nextPart = performance.now() + Math.max(300, 5 * (performance.now() - begun)); // leave time for the visitor on slow devices
}
const isReady = () => [mapRequest(), areaRequest()].every((request) => !request || !!tableOf(request));

// ---------- progress, shown on top of the map ----------

let waiting = null; // { since, done, last }: when this wait began, directions finished since then, and when the last one was
const STALLED = 60e3; // ms without any result

/** A lasting message, for when the model cannot run. */
function say(text) {
  waiting = null;
  $('calc').hidden = false;
  $('calc').classList.add('bad');
  $('calc-text').textContent = text;
  $('calc-left').textContent = '';
}

function showProgress() {
  if (unable) return;
  if (isReady()) { waiting = null; $('calc').hidden = true; $('calc').classList.remove('bad'); return; }
  const needed = [mapRequest(), areaRequest()].filter(Boolean).map(keyOf);
  const runs = Object.values(running).filter((run) => needed.includes(run.key)), now = performance.now();
  const done = runs.reduce((sum, run) => sum + run.done, 0), total = runs.reduce((sum, run) => sum + run.total, 0);
  if (!waiting || done < waiting.done) waiting = { since: now, done, first: done, last: now };
  if (done > waiting.done) { waiting.done = done; waiting.last = now; }
  const part = total ? done / total : 0, left = ((now - waiting.since) / (done - waiting.first)) * (total - done) / 1000;
  $('calc').hidden = false;
  $('calc').classList.remove('bad');
  $('calc-text').textContent = now - waiting.last < STALLED ? 'Beregner skibslyden…' : 'Beregningen er meget langsom. Din enhed er måske for gammel til modellen.';
  $('calc-bar').value = part;
  $('calc-left').textContent = now - waiting.since > 2000 && left > 4 && left < 3600 ? `ca. ${left < 60 ? `${Math.ceil(left / 5) * 5} sek.` : `${Math.ceil(left / 60)} min.`}` : '';
}
setInterval(() => { if (waiting) showProgress(); }, 5000); // also when no results arrive

let drawn = { look: '' };
function drawNoise() {
  if (!map.getLayer('wind')) return; // the map style is still loading
  const request = mapRequest(), part = tableOf(request) ? null : partOf(request), rows = tableOf(request) ?? part?.rows;
  const look = request && `${keyOf(request)} ${state.indoors} ${dark.matches} ${part ? part.done : 'all'}`;
  if (state.noise && rows && drawn.look !== look) {
    // Colour by how far the average ship is above or below the hearing threshold.
    // Directions that are not calculated yet get a light shade. Unfinished pictures are coarser, to keep old phones responsive.
    const colours = [...CLASSES.map(([, name]) => css(name)), `${css('--accent')}38`];
    const picture = noisePicture(request.centre, colours, (km, bearing) => {
      if (part && !covers(rows, bearing)) return CLASSES.length;
      const m = margin(rows, km, bearing, state.indoors);
      return CLASSES.findIndex(([from]) => m >= from);
    }, part ? 320 : 640);
    showPicture('noise', picture, map.getLayer('traffic') ? 'traffic' : 'coast');
    drawn = { look };
  }
  if (!map.getLayer('noise')) return;
  map.setPaintProperty('noise', 'raster-opacity', rows ? 0.7 : 0.25); // fade the old picture while calculating
  map.setLayoutProperty('noise', 'visibility', state.noise && request ? 'visible' : 'none');
}

function showPicture(id, picture, below) {
  if (map.getSource(id)) { map.getSource(id).updateImage(picture); return; }
  map.addSource(id, { type: 'image', ...picture });
  map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0, 'raster-resampling': id === 'traffic' ? 'nearest' : 'linear' } },
    map.getLayer(below) ? below : 'wind');
}

function drawTraffic() {
  if (!map.getLayer('wind') || !shipTraffic) return;
  if (!map.getLayer('traffic')) {
    showPicture('traffic', trafficPicture(shipTraffic.cells, shipTraffic.grid, TRAFFIC.map(([from]) => from), TRAFFIC.map(([, name]) => css(name))), 'coast');
    map.setPaintProperty('traffic', 'raster-opacity', 0.8);
  }
  map.setLayoutProperty('traffic', 'visibility', state.traffic ? 'visible' : 'none');
}

// ---------- ships near the area, and the forecast ----------

let near = { key: '' };
/** Traffic within reach of the area, prepared once per place. */
function trafficHere() {
  const place = area(), key = `${place.lat} ${place.lon}`;
  if (near.key !== key) {
    const cells = nearby(shipTraffic.cells, place);
    near = { key, cells, moments: drawMoments(cells), ships: cells.reduce((s, c) => s + c.ships, 0) };
  }
  return near;
}

// tables: one per hour, filled in as they are finished. points: levels from them, outdoors and indoors.
let forecast = { key: '' };
const forecasts = new Map(); // finished ones, so that switching back is instant
async function updateForecast() {
  const { wx } = state, place = area();
  if (!place || !wx || unable) { renderForecast(); return; }
  const key = `${place.lat} ${place.lon} ${state.soil}`;
  if (forecast.key === key) { renderForecast(); return; }
  if (forecasts.has(key)) { forecast = forecasts.get(key); renderForecast(); return; }
  const hours = [], { directions, every, band } = FORECAST;
  for (let h = 0; h < wx.time.length; h += every) hours.push(h);
  if (hours.at(-1) !== wx.time.length - 1) hours.push(wx.time.length - 1);
  const mine = forecast = { key, hours, tables: [], points: {} };
  const far = reaches(trafficHere().cells, directions), used = far.flatMap((km, d) => (km ? [d] : [])); // only where ships are
  const rows = hours.map(() => new Array(directions)), left = hours.map(() => used.length); // the length gives the angle between directions
  renderForecast();
  try {
    const list = hours.flatMap((h) => {
      const all = paths(wx, land, h, place, true, { directions, soil: state.soil });
      return used.map((d) => ({ ...all[d], reach: far[d] }));
    });
    await calculate('forecast', list, true, [band], (index, row) => {
      const i = Math.floor(index / used.length);
      rows[i][used[index % used.length]] = row;
      if (--left[i] || forecast !== mine) return;
      mine.tables[i] = rows[i];
      renderForecast();
    });
    forecasts.set(key, mine);
    if (forecasts.size > 10) forecasts.delete(forecasts.keys().next().value);
    if (isReady()) lookAhead();
  } catch (err) { console.error(err); }
}

function renderForecast() {
  const { wx, indoors } = state, place = area(), svg = $('forecast'), { hearing } = BANDS[FORECAST.band];
  $('forecast-note').hidden = !!place;
  const last = wx ? wx.time.length - 1 : 48, view = { hearing, last, now: state.hour, pending: !!place && !!wx && !unable };
  const busy = (yes) => { $('chart-busy').hidden = !yes; $('chart-name').hidden = yes; }; // takes the place of the name, so that nothing moves
  if (!place || !wx || unable || !forecast.tables) { drawForecast(svg, [], view); busy(view.pending); return; }
  const { cells, moments } = trafficHere(), points = (forecast.points[indoors] ??= []);
  while (forecast.tables[points.length]) // up to the first hour that is not ready
    points.push({ hour: forecast.hours[points.length], ...combine(forecast.tables[points.length], cells, moments, indoors).bands[0] });
  const done = points.length === forecast.hours.length;
  drawForecast(svg, points, { ...view, pending: !done });
  busy(!done);
  if (!done) { svg.setAttribute('aria-label', 'Prognose for skibslyd ved 63 Hz. Den er ved at blive beregnet.'); return; }
  const peak = points.reduce((a, b) => (b.middle > a.middle ? b : a));
  svg.setAttribute('aria-label', `Prognose for skibslyd ved 63 Hz i dit område. Kraftigst omkring ${clock.format(wx.time[peak.hour] * 1000)}, typisk ${dB(peak.middle)} dB. Høregrænsen er omkring ${dB(hearing)} dB.`);
}
new ResizeObserver(() => renderForecast()).observe($('t'));

const dB = (x) => (x < -20 ? 'under −20' : number(x));
const range = (low, high) => (high < -20 ? dB(high) : `${dB(low)} til ${dB(high)}`);

/** A table that is still being filled, if it has all directions with ships in them. */
function enough(rows) {
  return rows && reaches(trafficHere().cells, rows.length).every((km, d) => !km || rows[d]) ? rows : null;
}

/** The answer for the chosen area, as text and numbers. */
function renderNoise() {
  const { indoors } = state, place = area(), rows = tableOf(areaRequest()) ?? enough(partOf(areaRequest())?.rows);
  $('mode-hint').textContent = state.mode === 'ship' ? 'Orange viser, hvor skibet kan høres. Træk i skibet for at flytte det.'
    : place ? 'Orange viser, hvor et skib skal være, for at du kan høre det.' : 'Vælg dit område for at se, hvor et skib skal være, for at du kan høre det.';
  renderShip();
  if (!place) $('noise').hidden = true;
  $('noise').style.opacity = rows ? '' : 0.45; // keep the old answer in view while calculating
  if (!place || !rows) return;
  $('noise').hidden = false;

  const { cells, moments, ships } = trafficHere(), { bands, audible } = combine(rows, cells, moments, indoors);
  const where = indoors ? 'indendørs' : 'udendørs', middle = bands[1];
  $('verdict').textContent = audible >= 0.9 ? `Skibene kan sandsynligvis høres ${where}`
    : audible >= 0.5 ? `Skibene kan sandsynligvis høres ${where} det meste af tiden`
      : audible >= 0.1 ? `Skibene kan måske høres ${where} nu og da` : `Skibene kan sandsynligvis ikke høres ${where}`;
  $('hum-text').textContent = ships < 0.05 ? `Der er sjældent store skibe inden for ${RANGE} km af dit område.`
    : `I gennemsnit sejler der ${number(ships, ships < 10 ? 1 : 0)} store skibe inden for ${RANGE} km. I dette vejr er de over høregrænsen ${
      audible < 0.01 ? 'mindre end 1' : audible > 0.99 ? 'mere end 99' : Math.round(audible * 100)} % af tiden. ${middle.passenger > middle.cargo + 3 ? 'Det meste af lyden kommer fra færger og krydstogtskibe.'
      : middle.cargo > middle.passenger + 3 ? 'Det meste af lyden kommer fra fragtskibe.' : 'Fragtskibe og færger bidrager omtrent lige meget.'}`;
  $('soil-text').textContent = state.soil === 'soft' ? 'Beregnet for blød jord. Med hård jord kan lyden være meget kraftigere.' : 'Beregnet for hård jord, som giver tæt på den kraftigst mulige lyd.';
  $('levels').innerHTML = bands.map((b) => `<tr><th scope="row">${number(b.hz, b.hz % 1 ? 1 : 0)} Hz</th><td>${dB(b.middle)}</td><td>${range(b.low, b.high)}</td><td>${dB(b.hearing)}</td></tr>`).join('');
}

/** What the test ship would give in the chosen area. */
function renderShip() {
  const { indoors } = state, place = area();
  $('mode-hint').hidden = !state.noise;
  $('ship-box').hidden = !state.noise || state.mode !== 'ship' || !state.ship || !state.wx;
  if ($('ship-box').hidden) return;
  $('ship-here').hidden = !outOfReach() || !trafficHere().cells.length;
  if (!place) { $('ship-text').textContent = 'Vælg dit område for at se, hvor kraftigt skibet er hos dig.'; return; }
  const { km, bearing } = offset(place, state.ship), distance = `Skibet ligger ${km.toFixed(0)} km fra dit område, mod ${compass(bearing, true)}.`;
  if (km > RANGE) { $('ship-text').textContent = `${distance} Modellen rækker kun ${RANGE} km.`; return; }
  const rows = tableOf(areaRequest()) ?? partOf(areaRequest())?.rows;
  if (!rows || !covers(rows, bearing)) { $('ship-text').textContent = `${distance} Beregner…`; return; }
  const ship63 = levels(rows, km, bearing, indoors)[1];
  const wind = pathConditions(state.wx, land, state.hour, place, bearing, true).weather[0].along[2]; // at 100 m, ship to listener
  $('ship-text').textContent = `${distance} ${wind > 1 ? 'Vinden hjælper lyden hen mod dig.' : wind < -1 ? 'Vinden er imod lyden.' : 'Vinden blæser på tværs eller er svag.'
  } Ved 63 Hz giver et gennemsnitligt skib dér ${dB(ship63.level)} dB i dit område. ${ship63.high < -20 ? 'Selv det kraftigste målte skib giver under −20 dB.' : `De målte skibe spænder fra ${range(ship63.low, ship63.high)} dB.`}${
    isShadow(rows, 1, km, bearing) ? ' Det er et groft skøn, for turbulens afgør, hvor meget der når frem.' : ''}`;
}

// ---------- place ----------

function setPlace(place, fly = false) {
  state.place = place;
  history.replaceState(null, '', `#${toHash(postcodes, place)}`);
  try { localStorage.setItem(PLACE_KEY, JSON.stringify(place)); } catch { /* storage blocked: keep it for this visit */ }
  if (fly) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    map[still ? 'jumpTo' : 'flyTo']({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), PLACE_ZOOM) });
  }
  render();
  updateNoise();
  updateForecast();
}

/** Show the area in the address, or else the saved one. A shared link does not replace the visitor's saved area. */
function openPlace() {
  const saved = readPlace();
  state.place = fromHash(postcodes, location.hash) ?? (saved && fromHash(postcodes, toHash(postcodes, saved)));
  if (!state.place) return;
  history.replaceState(null, '', `#${toHash(postcodes, state.place)}`);
  map.jumpTo({ center: [state.place.lon, state.place.lat], zoom: PLACE_ZOOM });
}
addEventListener('hashchange', () => { openPlace(); render(); updateNoise(); updateForecast(); });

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
    li.className = 'none'; li.textContent = 'Intet dansk postnummer eller bynavn passer';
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

const clock = new Intl.DateTimeFormat('da-DK', { timeZone: 'Europe/Copenhagen', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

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
    $('status').textContent = place ? 'Punktet ligger uden for vejrkortet. Vælg et sted i eller nær Danmark.' : 'Skriv dit postnummer for at se, om skibene kan høres hos dig.';
    return;
  }
  const ground = p.wind[0], inv = inversion(p.temp), top = p.temp.at(-1);
  $('headline').textContent = ground.speed < 0.5 ? 'Næsten vindstille ved jorden' : `Vind fra ${compass(ground.from, true)}, ${ground.speed.toFixed(0)} m/s`;
  $('layers').textContent = inv.gain >= 0.5
    ? `Der ligger varmere luft ovenover. I ${inv.z} m højde er den ${number(inv.gain, 1)} °C varmere end ved jorden.`
    : `Der er intet varmt lag ovenover. I ${top.z} m højde er luften ${number(Math.abs(top.value - p.temp[0].value), 1)} °C ${top.value <= p.temp[0].value ? 'koldere' : 'varmere'} end ved jorden.`;
  $('weather-age').hidden = !wx.late;
  if (wx.late) $('weather-age').textContent = `Vejrtjenesten svarer ikke lige nu. Her vises prognosen, der blev hentet ${clock.format(wx.fetched * 1000).replace(',', ' kl.')}.`;
  drawProfile($('weather'), p.temp, p.wind.map((w) => ({ ...w, name: compass(w.from) })));
  $('profile').innerHTML = WIND_HEIGHTS.map((z, i) => {
    const w = p.wind[i], t = p.temp[i];
    return `<tr><th scope="row">${i ? `${z} m` : 'Ved jorden'}</th><td>${number(t.value, 1)} °C</td><td>${w.speed.toFixed(0)} m/s fra ${compass(w.from, true)}</td></tr>`;
  }).reverse().join('');
}

// ---------- controls ----------

$('t').addEventListener('input', (e) => { direction = +e.target.value < state.hour ? -1 : 1; state.hour = +e.target.value; $('t').setAttribute('aria-valuetext', clock.format(state.wx.time[state.hour] * 1000)); render(); drawWind(); updateNoise(); renderForecast(); });
$('show-noise').addEventListener('change', (e) => { state.noise = e.target.checked; $('modes').disabled = !state.noise; showShip(); drawNoise(); render(); });
$('show-traffic').addEventListener('change', (e) => { state.traffic = e.target.checked; drawTraffic(); });
$('modes').addEventListener('change', (e) => {
  state.mode = e.target.value;
  if (state.mode === 'ship' && (!state.ship || outOfReach())) bringShip(); else { showShip(); updateNoise(); }
});
$('ship-here').addEventListener('click', bringShip);
$('soil').addEventListener('change', (e) => { state.soil = e.target.value; updateNoise(); updateForecast(); });
$('where').addEventListener('change', (e) => { state.indoors = e.target.value === 'in'; drawNoise(); render(); renderForecast(); });
$('show-wind').addEventListener('change', (e) => { state.wind = e.target.checked; $('heights').disabled = !state.wind; popup.remove(); drawWind(); });
$('heights').addEventListener('change', (e) => { state.height = +e.target.value; drawWind(); });
$('show-sea').addEventListener('change', (e) => {
  state.sea = e.target.checked;
  if (map.getLayer('sea')) map.setLayoutProperty('sea', 'visibility', state.sea ? 'visible' : 'none');
});

async function start() {
  $('retry').hidden = true; $('status').hidden = false; $('status').textContent = 'Henter vejret…';
  try {
    const file = (name) => fetch(`data/${name}.json`).then((res) => { if (!res.ok) throw new Error(`${name}: ${res.status}`); return res.json(); });
    const [wx, coastline, traffic] = await Promise.all([loadWeather(), land ?? file('land'), shipTraffic ?? file('traffic')]);
    land = coastline;
    shipTraffic = traffic.cells ? traffic : { grid: traffic.grid, cells: decodeTraffic(traffic) };
    state.wx = wx;
    if (state.mode === 'ship' && !state.ship) bringShip();
    const last = state.wx.time.length - 1;
    state.hour = Math.min(state.hour, last);
    Object.assign($('t'), { max: last, value: state.hour, disabled: false });
    $('end').textContent = `+${last} t`;
    render(); drawWind(); drawTraffic(); updateNoise(); updateForecast();
  } catch (err) {
    console.error(err);
    $('status').textContent = 'Vejret kunne ikke hentes. Tjek din forbindelse, eller prøv igen om lidt.';
    $('retry').hidden = false;
  }
}
$('retry').addEventListener('click', start);

$('about-open').addEventListener('click', () => { $('about').showModal(); $('about').scrollTop = 0; });
$('about-close').addEventListener('click', () => $('about').close());
$('about').addEventListener('click', (e) => { if (e.target === $('about')) $('about').close(); }); // a click beside the panel

postcodes = await fetch('data/postcodes.json').then((r) => (r.ok ? r.json() : []), () => []);
openPlace();
render();
renderForecast();
start();
if (document.activeElement === q && q.value && q.value !== state.place?.label) showHits();
window.shiphumStarted = true; // see the script in index.html
