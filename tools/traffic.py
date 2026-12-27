#!/usr/bin/env python3
"""Average ship traffic per map cell, from the Danish AIS archive [dma-ais].

    python3 tools/traffic.py CACHE_DIR [YYYY-MM-DD ...]

Each day is a zip of 500-700 MB. It is read as a stream and never stored. What is kept in CACHE_DIR is one
position per ship every 10 minutes, for ships of 90 m or more under way. All days in CACHE_DIR are then averaged
into site/data/traffic.json. That file holds only the average number of ships per cell, not single ships.
"""
import csv
import json
import struct
import sys
import urllib.request
import zlib
from pathlib import Path

URL = 'https://s3.eu-central-1.amazonaws.com/aisdata.ais.dk/aisdk-{}.zip'
OUT = Path(__file__).resolve().parent.parent / 'site/data/traffic.json'
# One day a month, with the weekdays spread out.
DAYS = ['2026-01-12', '2026-02-10', '2026-03-11', '2026-04-16', '2026-05-22', '2026-06-13',
        '2026-07-19', '2026-08-17', '2026-09-15', '2026-10-14', '2026-11-21', '2026-12-18']
BOX = (53.6, 58.8, 6.3, 17.2)  # lat, lon: Denmark plus the 80 km the noise model reaches
MIN_LENGTH = 90  # metres
SPEED = (3, 45)  # knots: under way, and not a faulty value
STEP = 10  # minutes
DLAT, DLON = 0.02, 0.035  # about 2.2 km


def lines(stream):
    """Text lines from the single file inside a zip, decompressed while it downloads."""
    head = stream.read(30)
    if head[:4] != b'PK\x03\x04':
        raise ValueError('not a zip file')
    name, extra = struct.unpack('<HH', head[26:30])
    stream.read(name + extra)
    z = zlib.decompressobj(-15)
    tail = b''
    while not z.eof:
        block = stream.read(1 << 20)
        if not block:
            raise ValueError('the download stopped early')
        parts = (tail + z.decompress(block)).split(b'\n')
        tail = parts.pop()
        yield from parts
    if tail:
        yield tail


def read_day(day):
    """Rows of (time step, ship number, lat, lon, 1 for passenger ships)."""
    seen, length, kind, kept = set(), {}, {}, []
    with urllib.request.urlopen(URL.format(day), timeout=60) as stream:
        for line in lines(stream):
            f = line.split(b',', 8)
            if len(f) < 9 or f[1] != b'Class A':
                continue
            try:
                lat, lon = float(f[3]), float(f[4])
            except ValueError:
                continue
            if not (BOX[0] <= lat <= BOX[1] and BOX[2] <= lon <= BOX[3]):
                continue
            t = (int(f[0][11:13]) * 60 + int(f[0][14:16])) // STEP
            if (f[2], t) in seen:
                continue
            row = next(csv.reader([line.decode('utf-8', 'replace')]))
            if len(row) < 17:
                continue
            # Length and type come in separate messages, so collect them over the whole day.
            if row[16]:
                length[f[2]] = max(length.get(f[2], 0), float(row[16]))
            if row[13] not in ('', 'Undefined'):
                kind[f[2]] = row[13]
            if not row[7]:
                continue
            seen.add((f[2], t))
            if SPEED[0] <= float(row[7]) <= SPEED[1]:
                kept.append((t, f[2], lat, lon))
    number = {}
    return [(t, number.setdefault(m, len(number)), round(lat, 4), round(lon, 4),
             int(kind.get(m) in ('Passenger', 'HSC')))
            for t, m, lat, lon in kept if length.get(m, 0) >= MIN_LENGTH]


def average(files):
    """Mean number of ships in each cell at any moment, for cargo ships and passenger ships."""
    cells = [{}, {}]
    for path in files:
        for _, _, lat, lon, passenger in json.loads(path.read_text()):
            key = (int((lat - BOX[0]) / DLAT), int((lon - BOX[2]) / DLON))
            cells[passenger][key] = cells[passenger].get(key, 0) + 1
    n = len(files) * 24 * 60 // STEP
    return [[(i, j, c / n) for (i, j), c in sorted(layer.items())] for layer in cells]


def main():
    cache = Path(sys.argv[1])
    cache.mkdir(parents=True, exist_ok=True)
    for day in sys.argv[2:] or DAYS:
        path = cache / f'{day}.json'
        if path.exists():
            continue
        rows = read_day(day)
        path.write_text(json.dumps(rows))
        print(day, len(rows), 'positions,', len({r[1] for r in rows}), 'ships', flush=True)
    files = sorted(cache.glob('????-??-??.json'))
    cargo, passenger = average(files)
    nlon = int((BOX[3] - BOX[2]) / DLON) + 1

    def pack(layer):
        # Pairs of cell number and ships per 1000 moments. Cells seen only once or twice add nothing audible.
        return [x for i, j, c in layer if c * len(files) * 144 >= 3 for x in (i * nlon + j, round(c * 1000, 1))]

    OUT.write_text(json.dumps({
        'source': 'Danish Maritime Authority, AIS archive', 'days': [f.stem for f in files], 'min_length': MIN_LENGTH,
        'grid': {'lat0': BOX[0], 'lon0': BOX[2], 'dlat': DLAT, 'dlon': DLON, 'nlon': nlon},
        'cargo': pack(cargo), 'passenger': pack(passenger),
    }, separators=(',', ':')))
    print(f'{len(files)} days, {OUT.stat().st_size // 1024} kB, ships at any moment:',
          f'cargo {sum(c for *_, c in cargo):.0f}, passenger {sum(c for *_, c in passenger):.0f}')


if __name__ == '__main__':
    main()
