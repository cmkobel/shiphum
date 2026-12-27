# shiphum

A static website that simulates how low-frequency hum from ships carries in over land in Denmark. It is a scientific project: the predictions will later be tested with microphones. See README.md for status and steps.

## Commands

- Run locally: `python3 serve.py`, then http://localhost:8000. No build step; reload to see changes.
- Tests: `node --test tests/*.test.mjs`
- A push to `main` runs the tests and publishes `site/` to GitHub Pages.

## Layout

- `site/` is exactly what gets published.
- `site/js/weather.js`: weather request, grid, interpolation. No DOM access, so it can be tested in Node.
- `site/js/places.js`: postcode search. No DOM access.
- `site/js/main.js`: map, sidebar, time slider.
- `site/vendor/`: copied libraries. Do not edit; replace with a new release.

## Rules

- **Privacy.** The repo is public. Never commit anyone's home position, hum notes or recordings. Use 8000 Aarhus C as the example place. The visitor's position must not be sent to any service, which is why weather is fetched for a fixed grid.
- **References.** Every method, constant and dataset gets an entry in REFERENCES.md and is cited by key where it is used. Only mark a source as read if it was read. Ask the user for papers that are behind a paywall; they have library access.
- **Uncertainty.** Show predictions as ranges. Ships differ by about ±20 dB [genell2024].
- **Testable predictions.** A noise prediction is a level in dB per frequency band, at a place and time (UTC), so that a recording can be compared with it.
- **Static only.** No server and no secret keys in the site. Heavy work, such as the AIS archive, is done offline and committed as small files.

## Conventions

- SI units. Heights are metres above the surface.
- Wind is stored as `u` (towards east) and `v` (towards north). `from` is the compass direction it blows from.
- Times are UTC in data and Europe/Copenhagen on screen.
- Map style icons share one namespace with ours. The style already has an icon called `arrow`, so prefix ours with `shiphum-`.
- After changing the map, look at it in a browser. Unit tests cannot see an arrow that points the wrong way.

## Decisions

- **Traffic forecast:** use average traffic per map cell, about 2 km, and let the weather forecast do the rest. Live ship positions are not needed. In a trial on three December days, average traffic predicted the summed level at one place on the east coast of Jutland to within about 2 dB.
- **Ferries and moored ships** are shown separately from the main lanes.
- **Solver:** a Crank–Nicolson parabolic equation in the browser. A trial version agreed with the exact still-air solution to 0.1 dB at 10 km and about 2 dB at 20 km. It needs a floor upwind, because it leaves out turbulence.
- **aisstream.io** closes on 31 December 2026. Do not build on it.

The trial results come from scripts that are not in this repo. Treat them as provisional until steps 2 and 3 reproduce them here.
