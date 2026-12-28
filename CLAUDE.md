# shiphum

A static website that simulates how low-frequency hum from ships carries in over land in Denmark. It is a scientific project: the predictions will later be tested with microphones. See README.md for status and steps.

## Commands

- Run locally: `python3 serve.py`, then http://localhost:8000. No build step; reload to see changes.
- Tests: `node --test tests/*.test.mjs`
- A push to `main` runs the tests and publishes `site/` to GitHub Pages.

## Layout

- `site/` is exactly what gets published.
- `site/js/weather.js`: weather request, grid, interpolation. No DOM access, so it can be tested in Node.
- `site/js/format.js`: Danish number format (decimal comma, real minus sign). Use it for every number with decimals or a sign.
- `site/js/places.js`: postcode search, and the area in links (`#8000` or `#56.154,10.203`). No DOM access.
- `site/js/pe.js`: the solver, one direction and frequency at a time. No DOM access.
- `site/js/noise.js`: ship loudness, hearing, weather along a path, levels. No DOM access. All acoustic constants are here.
- `site/js/traffic.js`: adds up average traffic at one place. No DOM access.
- `site/js/pool.js`, `site/js/noise-worker.js`: run the solver in background workers.
- `site/js/pictures.js`, `site/js/chart.js`: noise and traffic pictures; forecast and weather charts.
- `site/js/main.js`: map, sidebar, time slider.
- `tools/traffic.py`, `tools/land.py`: make `site/data/traffic.json` and `land.json`. `tools/check_traffic.mjs` checks the traffic average against real positions. `tools/check_kalmar.mjs` checks the model against sound measured over 10 km of sea.
- `tools/predict.mjs`: predicts the levels at a place for past hours, as CSV, with the site's own model and archived weather.
- `papers/`: the user's copies of papers. Ignored by git. They are copyrighted, so never commit or publish them.
- `site/vendor/`: copied libraries. Do not edit; replace with a new release.

## Rules

- **Privacy.** The repo is public. Never commit anyone's home position, hum notes or recordings. Use 8000 Aarhus C as the example place. The visitor's position must not be sent to any service, which is why weather is fetched for a fixed grid.
- **References.** Every method, constant and dataset gets an entry in REFERENCES.md and is cited by key where it is used. Only mark a source as read if it was read. Ask the user for papers that are behind a paywall; they have library access.
- **Uncertainty.** Show predictions as ranges. Ships differ by about ±20 dB [genell2024].
- **Testable predictions.** A noise prediction is a level in dB per frequency band, at a place and time (UTC), so that a recording can be compared with it.
- **Static only.** No server and no secret keys in the site. Heavy work, such as the AIS archive, is done offline and committed as small files.

## Conventions

- **The explanation panel** (`#about` in `index.html`) describes the model to visitors. Update it when the model changes. Its numbered sources must be in `REFERENCES.md`, and each number must stand by a claim that the source itself makes. Keep the results that speak against the model.
- **Language:** everything a visitor sees or a screen reader says is in Danish, including map names, `aria-label` and errors. Code, comments, commits and documents are in English.
- SI units. Heights are metres above the surface.
- Wind is stored as `u` (towards east) and `v` (towards north). `from` is the compass direction it blows from.
- Bearings are compass degrees. In `noise.js` distances are in km, in `pe.js` in metres.
- `heard` means a map around the listener: the solver starts there and the wind is reversed.
- Times are UTC in data and Europe/Copenhagen on screen.
- Map style icons share one namespace with ours. The style already has an icon called `arrow`, so prefix ours with `shiphum-`.
- The directions of a table are independent, so the map fills in direction by direction when a table takes more than 0.7 s. The order is a fan that opens from upwind of the area, or downwind of the test ship (`fan`). Do not put directions with ships first: it gives the answer sooner, but the picture then looks random. The answer appears when all directions with ships are done. A table with directions left out must still have its full length, because `lookup` gets the angles from it.
- The test ship is only on the map in the view "Prøv et skib". It never moves by itself while the visitor watches; out of reach, a button offers to move it. Without an area nothing is calculated.
- `#calc` on top of the map shows progress, and says so if the browser cannot run the model. The plain script in `index.html` covers browsers that cannot even start `main.js`, so keep it to old JavaScript.
- After changing the map, look at it in a browser. Unit tests cannot see an arrow that points the wrong way.

## Decisions

- **Weather requests:** one request covers all of Denmark (88 points) and counts as many calls at Open-Meteo, so a few dozen page loads in an hour can use up the free limit for a network. The browser therefore keeps a forecast for 3 hours, and longer as a reserve. Browser tests must use made-up weather (`tests/fake-weather.mjs`), never the real service.
- **Past weather:** Open-Meteo keeps the DMI forecasts at all our heights from 2024-06-28T12, so there is no need to save forecasts ourselves.
- **Traffic forecast:** use average traffic per map cell, about 2 km, and let the weather forecast do the rest. Live ship positions are not needed.
- **What counts as traffic:** ships of 90 m or more moving at 3 knots or more, one day a month. Ferries and cruise ships are kept apart from cargo ships in the file, and the site says which of them dominates. Ships at berth are left out, because their loudness is unknown.
- **Range of levels:** drawn from random moments, with ships independent of each other and loudness normally distributed in dB.
- **Ground:** the visitor chooses soft (200 cgs rayls, farmland [gilbert1989]) or hard (4 × 10⁵, fitted at 80 Hz in [bolin2009]). Soft is the start value. The choice changes levels near the coast by up to about 35 dB in light wind, and no measurement settles it, so never present one of them as the answer. The case for hard is weak: the 80 Hz levels behind it differ by at least 9 to 13 dB between the paper and its report [boue2007], and at 200 Hz only soft fits.
- **Solver:** a wide-angle Crank–Nicolson parabolic equation in the browser, with 5 grid points per wavelength and steps of 1.4 wavelengths. That is usually within 0.6 dB rms of a much finer grid. The sound speed must be averaged over each grid cell: point values near the ground gave errors of several dB.
- **Speed:** old phones are 10 to 20 times slower than a new laptop, so every calculation counts. The equations are solved from the bottom and the top at the same time, a direction stops when the strongest sound left is 10 dB below the upwind limit, and the forecast only covers directions with ships. None of this changes the levels: 29 of 307,200 values in 640 random weather cases moved by more than 0.05 dB, at most 1.8 dB and all beyond 50 km. Compare with the old results in the same way after changing the solver.
- **One frequency per band:** averaging over ±11 % in distance stands in for a band average and is much faster. It is within 1 to 1.6 dB rms of a six-frequency average, coasts included. The average must follow the local trend: a plain energy average gave 5 dB too much behind a coast.
- **Upwind limit:** the solver leaves out turbulence and goes far too low upwind, so `noise.js` sets a floor (`SHADOW`). It dominates everything upwind and is the weakest assumption in the model.
- **Source level:** Figure 29 in [genell2024] was read from the pixels of the chart. The conversion to sound power assumes 250 m and full water reflection. The report also mentions a 6 dB correction for one of its sensors, so the average could be up to 6 dB higher.
- **Grid height:** 1200, 900 and 600 m for 31.5, 63 and 125 Hz. With 450 m, light wind (0.5 to 2 m/s) was wrong by about 4 dB rms at 31.5 Hz. Always include light wind when testing the solver.
- **Perfectly uniform still air** is off by up to 2 dB at 20 km and up to about 8 dB at 80 km. Real weather is rarely that uniform.
- **aisstream.io** closes on 31 December 2026. Do not build on it.
