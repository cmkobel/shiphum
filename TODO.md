# To do

Planned work that is not covered by the steps in README.md. Keys in brackets refer to REFERENCES.md.

## Test the model against published measurements

The first test is done and the model did not pass on the weather: see README.md. These tests come before our own microphones (step 5). They are offline checks and do not need to be shown on the site. In order of value:

- [x] **1. Sound over 10 km of sea [bolin2009], [boue2007].** Done on 2026-12-28, result in README.md. The closest match to our case: 80, 200 and 400 Hz from a lighthouse in the Kalmar Strait (source at 30 m) to a microphone on Öland (1.7 m high, 750 m inland), 15 to 21 June 2005. The report [boue2007] lists every measurement with its time. The sound speed profiles are read from the colours of Figure 4 in the paper.
  - **Plan, written on 2026-12-28 before the model was run on these data.**
  - *Known problem.* At 200 and 400 Hz the report and the paper show the same measurements. At 80 Hz the loss in the paper is 12 to 16 dB lower than in the report, on every day, and neither explains why. (Corrected after the test: 9 to 13 dB by the report's formula, which subtracts another 3 dB, or 14 to 18 dB if converted like 200 Hz.) The absolute level at 80 Hz can therefore not be judged. The model is compared with both.
  - *Model.* As on the site: water hard, land soft (200) or hard (4 × 10⁵), average over ±11 % in distance, upwind limit `SHADOW`. Only the weather differs: the measured profile, the same along the whole path. 80 and 200 Hz.
  - *Is the solver right?* Without the upwind limit and with the ground of the paper, compare with their calculation without turbulence, the black curve in Figure 6. Agreement: within 6 dB rms in the hours where that curve is below 100 dB.
  - *Does the weather have the right effect?* Compare hourly means after removing the average difference. Agreement: correlation of at least 0.7, and a spread of the differences that is at most 8 dB and smaller than the spread of the measurements themselves.
  - *Is the level right?* 200 Hz only. Agreement: average difference of at most 5 dB. Each ground is judged on its own.
  - *Reading errors.* Repeat with random errors of 0.5 m/s in the profiles and with the time of the profiles moved by an hour, and report how much the results move.
  - Hours in sound shadow are listed separately, because they test `SHADOW` (item 2) and not the solver.
  - *Left over.* Ask the authors which 80 Hz levels are right, and for the original profiles. Read the wind profiles in Appendix 2 of [boue2007] to replace the colour readings. The report also has measurements from June 2006, but no profiles for them.
- [ ] **2. The upwind limit (`SHADOW` in `noise.js`).** The weakest assumption in the model, based on measurements at 230 m and 1.4 km. In [bolin2009] the receiver was in sound shadow for more than 60 % of the week, and the authors conclude that turbulence must be included.
  - Compare the measured shadow levels at 10 km with our fixed limit of 25 dB below a hard surface. First look, from item 1 at 200 Hz: the limit gives a loss of 106 dB. In the hours where it decided the level, the measured loss was 81 to 104 dB, so the sound was louder than the limit. In other hours the measured loss reached 118 dB.
  - If the limit is wrong, choose between a new value, one that depends on frequency or distance, and the turbulence method in the paper. Do not tune it to this one week and then count the same week as a test.
- [ ] **3. Range of levels over 5 km of sea [konishi2000], [konishi2001].** Hourly measurements for 14 months.
  - Compare the spread of excess attenuation, and how it changes with wind along the path, with what the model gives for similar weather.
  - The lowest band is 250 Hz, above our three bands, so this tests the weather effects and not our levels. Source and receiver were directional, which must be allowed for.
- [ ] **4. Solver against open test cases [koenecke2023].** Ten cases over land, 178 to 845 m, with measured losses, their modelled losses and the model inputs.
  - Read the README and the `.mat` files. Check which frequencies are included: they may start at 80 Hz.
  - Add as an automated test if the files can be used. The data are CC BY-SA 3.0, so check the terms before committing anything derived from them.
- [ ] **5. Many kinds of weather [guillaume2025].** Fourteen months at five microphones, 325 to 1400 m from a wind farm, with measured wind and temperature profiles.
  - Compare level differences between microphones, because the sound power is not given. Leave out periods with trains and aircraft, and check for background noise.
  - Process offline and keep only a small summary. The licence is listed as GPL-3.0-or-later, so check it before committing derived data.

For each test, write down beforehand what counts as agreement, and report the result in README.md even if the model does badly.

## Wind turbines as background noise

Turbines hum in the same bands as ships, are often much closer, and also depend on the wind. A recording could therefore match the ship prediction for the wrong reason. This comes after the first tests above and before microphone recordings are interpreted (step 5).

- [ ] **1. Do they matter? An offline comparison.** Compare the level from turbines with the level from ships at a few places: one near a shipping lane, one inland, and 8000 Aarhus C.
  - Positions, hub heights and sizes: the Danish Energy Agency's register of wind turbines. Check its format and licence first.
  - Loudness by band and wind speed: Møller, H., & Pedersen, C. S. (2011). Low-frequency noise from large wind turbines. *J. Acoust. Soc. Am.*, 129(6), 3727–3744. https://doi.org/10.1121/1.3543957. Not read yet. The copy in `papers/moller2011.pdf` is the authors' accepted manuscript, free from Aalborg University.
  - Let `pe.js` return the level at hub height as well as at funnel height, from the same run.
  - Include light wind, wind from several directions, and both soft and hard ground.
  - `SHADOW` is based on low sources. Check whether it can be used for a hub at about 100 m.
  - They matter if they come within 10 dB of the ships in any band while the ships are audible. If that is rare, a note on the site is enough and step 2 is dropped.
- [ ] **2. Show them on the site.** A separate line for wind turbines, never added to the ship level, so that it is clear which source should dominate at a place and time.
- [ ] **3. Choose microphone places** far from turbines, whatever the outcome of step 1. This only needs the positions.

Add the register and the paper to REFERENCES.md when they are used.

## Equipment for our own recordings (step 5)

The Raspberry Boom, a cheap infrasound sensor, was considered. It is a possible supplement but not the main instrument: it takes 100 samples per second and its response ends at about 44 Hz ([specifications](https://manual.raspberryshake.org/_downloads/a82928be1e5dbe34f926aa76614b787d/SpecificationsforBoom_SnB.pdf)). That covers our 31.5 Hz band but not 63 or 125 Hz, and the hum is probably heard mostly at 63 Hz and up.

- [ ] **1. Look for existing Boom stations near the coast** in Denmark, Sweden and Germany, in the public Raspberry Shake archive (network `AM`, channel `HDF`). It is not known whether there are any.
  - Read the [data licence](https://data.raspberryshake.org/) first. Using the archive means accepting it, and it restricts redistribution.
  - If there is one, test whether the 31.5 Hz level follows the wind as predicted. Check first that the sensor's self-noise at 31.5 Hz is well below the predicted level: the plot in the specifications has no usable pressure units.
- [ ] **2. Choose a microphone for all three bands.** A calibrated measurement microphone with low self-noise from about 30 to 160 Hz, a good windshield and a small recorder, such as a Raspberry Pi. Compare its self-noise per band with the predicted levels before buying.
- [ ] **3. Buy a Boom only if tones below 20 Hz are useful.** Large ship engines and propellers should give steady tones at roughly 5 to 20 Hz, which could tell ships from wind turbines. This is an assumption without a source yet, and the model has no bands that low.
  - Check what a station publishes about its position before connecting it. No one's home position may become public.

Add the sensor and the archive to REFERENCES.md when they are used.

## References

- [ ] Update REFERENCES.md: put konishi2000 and konishi2001 to "yes" or "partly" once the parts used have been read.
