# shiphum

Simulating how low-frequency hum from ships carries in over land in Denmark, depending on the weather.

**Site:** https://cmkobel.github.io/shiphum/

The question behind it: can the combined hum of many ships in a shipping lane be heard on land, even when a single ship cannot? The site is meant to make predictions that microphone recordings can later confirm or reject.

## Status

| Step | Content | State |
|---|---|---|
| 1 | Map, postcode search, wind and temperature up to 250 m, 48 hours ahead | done |
| 2 | Noise model for one ship in the forecast weather | done, first version |
| 3 | Average ship traffic for all of Denmark, from the public AIS archive | next |
| 4 | Comparison with notes of when the hum is heard | planned |
| 5 | Comparison with microphone recordings | planned |

## The noise model

For each of 48 directions the browser solves how sound travels through the forecast wind and temperature, out to 80 km, in three one-third octave bands (31.5, 63 and 125 Hz). The result is a level in dB that a microphone can be compared with. The map shows either where a ship would have to be to be heard in the chosen area, or where one test ship is heard.

What has been checked:

- Still air: within 0.7 dB of the exact solution from 2 to 10 km.
- Swapping ship and listener and reversing the wind gives the same loss within 0.2 dB in five test profiles.
- Forecast weather: about 0.3 dB rms from a much finer grid, over 90 combinations of hour, direction and band. Under 0.5 dB rms in light-wind test cases.

These checks show that the equations are solved correctly. They do not show that the predictions are right. That takes measurements. The main uncertainties:

- **Ships.** The quietest and loudest of 288 measured ships are up to 27 dB below and 17 dB above the average [genell2024].
- **Upwind.** Turbulence decides the level there. The model uses a fixed limit, 25 dB below sound over a hard surface, based on measurements at 230 m and 250 Hz [mcbride1992]. At tens of kilometres and lower pitch this is a guess.
- **Land.** Hills, buildings and forest are ignored, and land reflects like water. Levels inland are probably too high.
- **Background noise.** Audible means above the average hearing threshold in silence. Wind, waves and traffic can cover the hum.

## Run it on your own computer

```sh
python3 serve.py
```

Open http://localhost:8000 and reload the page after a change. There is nothing to install or build. The page needs an internet connection for the map and the weather.

Run the tests with Node 22 or newer:

```sh
node --test tests/*.test.mjs
```

A push to `main` runs the tests and publishes `site/`.

## Privacy

The chosen area is stored only in the browser. Weather is always fetched for the whole country, so the weather service does not see the area. The map provider can see which part of the map is being viewed.

## Sources

Literature, data sources and licences are listed in [REFERENCES.md](REFERENCES.md).
