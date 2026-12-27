#!/usr/bin/env python3
"""Land or sea on a grid of about 1 km, from Natural Earth 1:10m [naturalearth].

    python3 tools/land.py

Writes site/data/land.json. Each row holds the columns where land starts and stops, from south to north.
"""
import json
import urllib.request
from pathlib import Path

BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
FILES = ['ne_10m_land.geojson', 'ne_10m_minor_islands.geojson']
OUT = Path(__file__).resolve().parent.parent / 'site/data/land.json'
LAT0, LON0, DLAT, DLON, NLAT, NLON = 53.6, 6.3, 0.01, 0.0175, 520, 623


def rings():
    for name in FILES:
        with urllib.request.urlopen(BASE + name, timeout=60) as r:
            for feature in json.load(r)['features']:
                g = feature['geometry']
                for polygon in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
                    yield from polygon


def main():
    crossings = [[] for _ in range(NLAT)]
    top, right = LAT0 + NLAT * DLAT, LON0 + NLON * DLON
    for ring in rings():
        if max(p[1] for p in ring) < LAT0 or min(p[1] for p in ring) > top or min(p[0] for p in ring) > right:
            continue
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
            if y1 == y2:
                continue
            lo, hi = sorted((y1, y2))
            for i in range(max(0, int((lo - LAT0) / DLAT) - 1), min(NLAT, int((hi - LAT0) / DLAT) + 2)):
                y = LAT0 + (i + 0.5) * DLAT
                if lo <= y < hi:
                    crossings[i].append((x1 + (y - y1) * (x2 - x1) / (y2 - y1) - LON0) / DLON - 0.5)
    rows = []
    for xs in crossings:
        xs.sort()
        row = []
        for a, b in zip(xs[::2], xs[1::2]):  # land lies between every other pair of crossings
            start, stop = max(0, int(a) + 1 if a >= 0 else 0), min(NLON, int(b) + 1 if b >= 0 else 0)
            if stop > start:
                row += [start, stop]
        rows.append(row)
    OUT.write_text(json.dumps({'source': 'Natural Earth 1:10m, version 5.1.2',
                               'grid': {'lat0': LAT0, 'lon0': LON0, 'dlat': DLAT, 'dlon': DLON, 'nlon': NLON},
                               'rows': rows}, separators=(',', ':')))
    print(OUT.stat().st_size // 1024, 'kB')


if __name__ == '__main__':
    main()
