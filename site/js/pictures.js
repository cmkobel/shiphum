// Pictures for the map: canvas images with the corner positions MapLibre needs. Colours are given as '#rrggbb'.
import { RANGE, destination, offset } from './noise.js';

const RAD = Math.PI / 180;
const mercatorY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const latitude = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD;
const rgba = (hex) => [1, 3, 5, 7].map((k) => parseInt(hex.slice(k, k + 2) || 'ff', 16)); // '#rrggbb' or '#rrggbbaa'

/** Paint an area. `colourAt(lat, lon)` returns a class number, or -1 for nothing. */
function paint({ west, east, south, north }, width, height, colours, colourAt) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d'), image = g.createImageData(width, height), shades = colours.map(rgba);
  const top = mercatorY(north), bottom = mercatorY(south);
  for (let j = 0; j < height; j++) {
    const lat = latitude(top + ((j + 0.5) / height) * (bottom - top));
    for (let i = 0; i < width; i++) {
      const k = colourAt(lat, west + ((i + 0.5) / width) * (east - west));
      if (k >= 0) image.data.set(shades[k], (j * width + i) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  return { url: c.toDataURL(), coordinates: [[west, north], [east, north], [east, south], [west, south]] };
}

/** `classAt(km, bearing)` gives the class number at a point around the centre. `size` is the width in pixels. */
export function noisePicture(centre, colours, classAt, size = 640) {
  const box = {
    west: destination(centre, 270, RANGE).lon, east: destination(centre, 90, RANGE).lon,
    south: destination(centre, 180, RANGE).lat, north: destination(centre, 0, RANGE).lat,
  };
  return paint(box, size, size, colours, (lat, lon) => {
    const { km, bearing } = offset(centre, { lat, lon });
    return km > RANGE ? -1 : classAt(km, bearing);
  });
}

/** Average traffic. `limits` are ships per cell, busiest first. */
export function trafficPicture(cells, grid, limits, colours) {
  const rows = Math.max(...cells.map((c) => Math.round((c.lat - grid.lat0) / grid.dlat + 0.5)));
  const sum = new Float32Array(rows * grid.nlon);
  const index = (lat, lon) => Math.floor((lat - grid.lat0) / grid.dlat) * grid.nlon + Math.floor((lon - grid.lon0) / grid.dlon);
  for (const c of cells) sum[index(c.lat, c.lon)] += c.ships;
  const box = { west: grid.lon0, east: grid.lon0 + grid.nlon * grid.dlon, south: grid.lat0, north: grid.lat0 + rows * grid.dlat };
  return paint(box, grid.nlon * 3, rows * 3, colours, (lat, lon) => limits.findIndex((x) => sum[index(lat, lon)] >= x));
}
