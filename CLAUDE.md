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
- `site/js/pe.js`: the solver, one direction and frequency at a time. No DOM access.
- `site/js/noise.js`: ship loudness, hearing, weather along a path, levels. No DOM access. All acoustic constants are here.
- `site/js/pool.js`, `site/js/noise-worker.js`: run the solver in background workers.
- `site/js/main.js`: map, sidebar, time slider, noise picture.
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
- Bearings are compass degrees. In `noise.js` distances are in km, in `pe.js` in metres.
- `heard` means a map around the listener: the solver starts there and the wind is reversed.
- Times are UTC in data and Europe/Copenhagen on screen.
- Map style icons share one namespace with ours. The style already has an icon called `arrow`, so prefix ours with `shiphum-`.
- After changing the map, look at it in a browser. Unit tests cannot see an arrow that points the wrong way.

## Decisions

- **Traffic forecast:** use average traffic per map cell, about 2 km, and let the weather forecast do the rest. Live ship positions are not needed. In a trial on three December days, average traffic predicted the summed level at one place on the east coast of Jutland to within about 2 dB.
- **Ferries and moored ships** are shown separately from the main lanes.
- **Solver:** a wide-angle Crank–Nicolson parabolic equation in the browser, with 5 grid points per wavelength and steps of 2 wavelengths. That is about 0.3 dB rms from a much finer grid. The sound speed must be averaged over each grid cell: point values near the ground gave errors of several dB.
- **One frequency per band:** averaging over ±11 % in distance matches a five-frequency band average to about 0.2 dB, and is much faster.
- **Upwind limit:** the solver leaves out turbulence and goes far too low upwind, so `noise.js` sets a floor (`SHADOW`). It dominates everything upwind and is the weakest assumption in the model.
- **Source level:** Figure 29 in [genell2024] was read from the pixels of the chart. The conversion to sound power assumes 250 m and full water reflection. The report also mentions a 6 dB correction for one of its sensors, so the average could be up to 6 dB higher.
- **Grid height:** 1200, 900 and 600 m for 31.5, 63 and 125 Hz. With 450 m, light wind (0.5 to 2 m/s) was wrong by about 4 dB rms at 31.5 Hz. Always include light wind when testing the solver.
- **Perfectly uniform still air** is off by up to 2 dB at 20 km and up to about 8 dB at 80 km. Real weather is rarely that uniform.
- **aisstream.io** closes on 31 December 2026. Do not build on it.

The traffic trial used scripts that are not in this repo. Treat it as provisional until step 3 reproduces it here.
