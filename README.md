# shiphum

Simulating how low-frequency hum from ships carries in over land in Denmark, depending on the weather.

**Site:** https://cmkobel.github.io/shiphum/ (in Danish)

The question behind it: can the combined hum of many ships in a shipping lane be heard on land, even when a single ship cannot? The site is meant to make predictions that microphone recordings can later confirm or reject.

## Status

| Step | Content | State |
|---|---|---|
| 1 | Map, postcode search, wind and temperature up to 250 m, 48 hours ahead | done |
| 2 | Noise model for one ship in the forecast weather | done |
| 3 | Average ship traffic for all of Denmark, and the sound of all ships together | done, first version |
| 4 | Comparison with notes of when the hum is heard | next: past hours can be predicted, see below |
| 5 | Comparison with microphone recordings | planned |

## The noise model

For each of 48 directions the browser solves how sound travels through the forecast wind and temperature, out to 80 km, in three one-third octave bands (31.5, 63 and 125 Hz). Water is a hard surface. Land is soft like farmland, or hard if you choose so. The losses are then combined with average ship traffic: 600 random moments are drawn from the traffic map, each ship with a random loudness. The result is a level in dB, with the range it falls in 80 % of the time, that a microphone can be compared with.

What has been checked:

- **Published case** with refraction over soft ground at 40 Hz [gilbert1989]: all ten peaks out to 5 km within 1 dB and 40 m.
- **Still air:** within 0.7 dB of the exact solution from 2 to 10 km.
- **Ship and listener swapped,** with the wind reversed: the same loss within 1.5 dB at 31.5 and 63 Hz, also across a coast.
- **Grid:** usually within 0.6 dB rms of a much finer grid. Up to about 1 dB in strong wind over land.
- **Traffic:** compared with real ship positions at three places, the predicted range holds about 80 % of the moments, as it should. The day's mean level is usually within 3 dB rms. It is much worse where only a few nearby ships are heard, such as upwind in Korsør. Run `node tools/check_traffic.mjs` to repeat this.

These checks show that the equations are solved correctly and that the traffic is realistic. They do not show that the predictions are right. That takes measurements.

### First test against measured sound: failed on the weather

Tones from a lighthouse, measured 750 m inland after 9 km of sea in the Kalmar Strait, 15 to 21 June 2005 [bolin2009, boue2007]. The model used the wind and temperature measured there. The limits for agreement were set before the first run. Run `node tools/check_kalmar.mjs` to repeat it.

| Question | Limit | 80 Hz | 200 Hz |
|---|---|---|---|
| Does the loss follow the weather from hour to hour? Correlation | at least 0.7 | 0.55, **no** | 0.49, **no** |
| Spread of the errors | at most 8 dB | 12 dB, **no** | 12 dB, **no** |
| Average level, soft ground | within 5 dB | cannot be judged | 4 dB too loud, **yes** |
| Average level, hard ground | within 5 dB | cannot be judged | 12 dB too loud, **no** |
| Same result as the authors' calculation without turbulence, rms | within 6 dB | 9 dB, **no** | 10 dB, **no** |

- **What it means.** The model gets the big differences between days partly right, but a single hour can be up to about 30 dB wrong. The authors' own calculation, with the original weather data and turbulence, would not have met the limits either: correlation 0.66 and 0.55, spread 10 dB.
- **80 Hz.** The paper gives losses 9 to 13 dB lower than the report behind it for the same days, without an explanation. That is by the report's own formula. If its numbers are converted in the way that makes 200 Hz agree, the difference is 14 to 18 dB. The daily means of the model are within about 5 dB of the report, by its formula, on four of seven days, and of the paper on two of six.
- **The authors' calculation is not a sure answer.** Their printed 80 Hz sound field is about 8 dB louder than is possible 1 km from the source. Ours is within 0.1 dB of the exact solution there in still air.
- **Weak points of the test.** The sound speed was read from the colours of a chart. Random errors of 0.5 m/s in it change the correlation by about 0.1, which is not enough to explain the result. The same profile was used along the whole path, and 200 Hz is above our bands. The 200 Hz level is compared on the scale of the paper. By the report's formula the measured loss is 5.5 dB lower. Soft ground is then 1 dB too quiet and hard ground 6 dB too loud, so the verdicts are the same.

### Main uncertainties


- **Ships.** The quietest and loudest of 288 measured ships are up to 27 dB below and 17 dB above the average [genell2024]. The average itself could be up to 6 dB higher, depending on how the report corrected its sensors.
- **Upwind.** Turbulence decides the level there. The model uses a fixed limit, 19 dB below free field. Measurements at 230 to 1400 m and 250 to 1200 Hz gave 15 to 25 dB [mcbride1992, gilbert1990]. At tens of kilometres and lower pitch this is a guess.
- **Ground on land.** This can decide the answer. In a light east wind (4 m/s) the typical 63 Hz level in central Aarhus is 33 dB with soft ground and 47 dB with hard ground, and the hum is audible outdoors 27 % or 100 % of the time. Soft is the published value for farmland [gilbert1989]. In the only comparable measurement, across 10 km of sea, the authors needed nearly hard ground at 80 Hz, although the shore was pasture [bolin2009]. That evidence is weak, because the 80 Hz levels are in doubt (see the test above). At 200 Hz soft ground fits and hard does not. The site starts with soft and lets you switch.
- **Terrain.** Hills, buildings and forest are ignored.
- **Not counted.** Ships under 90 m, ships at berth, and changes in traffic over the day and year.
- **Background noise.** Audible means above the average hearing threshold in silence. Wind, waves and traffic can cover the hum.

## Predict past hours

```sh
node tools/predict.mjs 8000 2026-12-20T21 2026-12-21T06 > prediction.csv
```

This gives the level in each band for every hour, for both kinds of ground, outdoors and indoors, to compare with notes and recordings. Hours are in UTC. The weather is DMI's archived forecast, which starts on 28 June 2024 [openmeteo]. It is made of the first hours of each model run, so this tests the sound model and not the forecast two days ahead. The place never leaves your computer.

## Update the traffic data

```sh
python3 tools/traffic.py CACHE_DIR
```

This reads one day a month from the Danish AIS archive, about 7 GB in total, as a stream. It takes a few minutes and writes `site/data/traffic.json`. The file holds averages per map cell, not single ships.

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

The chosen area is stored in the browser and in the page address after `#`, as a postcode (`#8000`) or as coordinates (`#56.154,10.203`). Browsers do not send that part to a server, but anyone who gets the link can see the area. Weather is always fetched for the whole country, so the weather service does not see the area. The map provider can see which part of the map is being viewed.

## Sources

Literature, data sources and licences are listed in [REFERENCES.md](REFERENCES.md).
