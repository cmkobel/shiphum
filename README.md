# shiphum

Simulating how low-frequency hum from ships carries in over land in Denmark, depending on the weather.

**Site:** https://cmkobel.github.io/shiphum/

The question behind it: can the combined hum of many ships in a shipping lane be heard on land, even when a single ship cannot? The site is meant to make predictions that microphone recordings can later confirm or reject.

## Status

| Step | Content | State |
|---|---|---|
| 1 | Map, postcode search, wind and temperature up to 250 m, 48 hours ahead | done |
| 2 | Noise model: how sound from a ship spreads in the current weather | next |
| 3 | Average ship traffic for all of Denmark, from the public AIS archive | planned |
| 4 | Comparison with notes of when the hum is heard | planned |
| 5 | Comparison with microphone recordings | planned |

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
