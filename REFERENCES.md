# References

Cite these by key in code comments and documents, for example `[salomons2001]`.

**Read** says how much of the source has been checked for this project: *yes* (the parts used were read), *partly*, or *no* (only the bibliographic details are confirmed, so nothing should rest on it yet).

## Ship noise

| Key | Reference | Use here | Read |
|---|---|---|---|
| genell2024 | Genell, A., Johansson, T., Andersson, C., Glebe, D., & Krång, A. S. (2024). *Ship noise in coastal regions: Final report of the SHIPNOISE project* (Report C 821). IVL Swedish Environmental Research Institute. ISBN 978-91-7883-572-0. [PDF](https://ivl.diva-portal.org/smash/get/diva2:1841207/FULLTEXT01.pdf) | Loudness of the average ship and the spread between ships: Figure 29, 288 passages at 200–300 m, read from the pixels of the chart. | yes |
| genell2025 | Genell, A., & Gustafson, A. (2025). A source model for airborne noise from ship traffic in fairways. *Forum Acusticum / EuroNoise 2025*, 5593–5599. https://doi.org/10.61782/fa.2025.0036 | Sound power of one ro-ro ferry under way, Table 1. Source height 40 m. | yes |
| johansson2024 | Johansson, T., Andersson, C., Genell, A., Winroth, J., & von Elern, F. (2024). *Noise from ships powered by LNG or electricity and its effects: Final report of the Silent@Sea project* (Report C 809). IVL. ISBN 978-91-7883-558-4. [PDF](https://www.diva-portal.org/smash/get/diva2:1982894/FULLTEXT01.pdf) | Spectra of individual ferries and tankers. Not used yet. | partly |
| fitzgerald2025 | Fitzgerald, C., Ottley, M., & Hancock, T. (2025). New Zealand ship noise management. *Australasian Coasts & Ports 2025*, Adelaide. [PDF](https://marshallday.squarespace.com/s/Coast-and-Ports-2025-New-Zealand-Ship-Noise-Management-2.pdf) | Low-frequency reference level of 108 dB(A) for moored container ships. Cross-check on genell2024. | partly |
| bernardini2025 | Bernardini, M., & Fredianelli, L. (2025). *Dataset of airborne sound power levels and third octave band spectra of passenger ships across different operational phases in the port of Split*. Zenodo. https://doi.org/10.5281/zenodo.18047028 (CC BY 4.0) | Possible cross-check for ferries, including at berth. Plots only. Not used yet. | partly (description only) |
| fredianelli2026 | Fredianelli, L., & Bassetti, E. (2026). *One-third-octave-band sound power spectra for passenger ships in transit in the Port of Split*. Zenodo. https://doi.org/10.5281/zenodo.25518473 (CC BY 4.0) | Possible cross-check for ferries under way: 173 passages, 20 Hz–8 kHz, as sound power per metre of route. Plots only. Not used yet. | partly (description only) |

## Sound propagation

| Key | Reference | Use here | Read |
|---|---|---|---|
| salomons2001 | Salomons, E. M. (2001). *Computational Atmospheric Acoustics*. Springer. https://doi.org/10.1007/978-94-010-0660-6 | Textbook on the method in `site/js/pe.js`. | no |
| gilbert1989 | Gilbert, K. E., & White, M. J. (1989). Application of the parabolic equation to sound propagation in a refracting atmosphere. *J. Acoust. Soc. Am.*, 85(2), 630–637. https://doi.org/10.1121/1.397587 | Original paper on the method in `site/js/pe.js`. The code was written from general knowledge of the method and tested against an exact solution, but not yet compared with this paper. | no |
| west1992 | West, M., Gilbert, K., & Sack, R. A. (1992). A tutorial on the parabolic equation (PE) model used for long range sound propagation in the atmosphere. *Applied Acoustics*, 37(1), 31–49. https://doi.org/10.1016/0003-682X(92)90009-H | Tutorial on the same method. | no |
| mcbride1992 | McBride, W. E., Bass, H. E., Raspet, R., & Gilbert, K. E. (1992). Scattering of sound by atmospheric turbulence: Predictions in a refractive shadow zone. *J. Acoust. Soc. Am.*, 91, 1336–1340. https://doi.org/10.1121/1.402462 | Upwind limit: Figure 7, measured levels at 230 m, 250 Hz and 2 m height, about 25 dB below a hard surface without refraction. Used far outside that range. | yes |
| bek995 | *Bekendtgørelse om støj fra vindmøller*, BEK nr. 995 of 26 August 2024. [PDF](https://www.retsinformation.dk/eli/lta/2024/995/pdf) | Table 1.4: sound insulation of Danish houses and air absorption at 10 °C and 80 % humidity. Equation 1.2.4: a simple formula for sound over sea, for comparison. | yes |

## Hearing

| Key | Reference | Use here | Read |
|---|---|---|---|
| iso226 | ISO 226, *Acoustics: Normal equal-loudness-level contours*. | Average hearing threshold: 59.5, 37.5 and 22.1 dB at 31.5, 63 and 125 Hz. **To check:** the numbers are from memory of the 2003 edition. They lie within about 3 dB of the measurements in Figure 7 of moller2004. | no |
| moller2004 | Møller, H., & Pedersen, C. S. (2004). Hearing at low and infrasonic frequencies. *Noise & Health*, 6(23), 37–57. [PDF](https://vbn.aau.dk/ws/portalfiles/portal/89856984/Moeller_and_Pedersen_2004.pdf) | People differ by about 5 dB (one standard deviation). A few hear low frequencies about 20 dB better than average. | partly |
| suzuki2024 | Suzuki, Y., Takeshima, H., & Kurakata, K. (2024). Revision of ISO 226 “Normal Equal-Loudness-Level Contours” from 2003 to 2023 edition: The background and results. *Acoust. Sci. & Tech.*, 45(1), 1–8. https://doi.org/10.1250/ast.e23.66 | The 2003 and 2023 editions differ by at most 0.6 dB. | partly |
| watanabe1990 | Watanabe, T., & Møller, H. (1990). Low frequency hearing thresholds in pressure field and in free field. *J. Low Freq. Noise Vib.*, 9(3), 106–115. https://doi.org/10.1177/026309239000900303 | Measured thresholds, to replace the numbers from memory. | no |
| kurakata2008 | Kurakata, K., & Mizunami, T. (2008). The statistical distribution of normal hearing thresholds for low-frequency tones. *J. Low Freq. Noise Vib. Act. Control*, 27(2), 97–104. https://doi.org/10.1260/026309208785844149 | How much people differ from the average threshold. | no |

## Measurements to test the model against

None of these is a recording of ship hum on land across several kilometres of sea. No open data of that kind was found on 2026-12-27. Nothing here is used in the code yet.

| Key | Reference | Use here | Read | Licence |
|---|---|---|---|---|
| koenecke2023 | Könecke, S., Hörmeyer, J., Bohne, T., & Rolfes, R. (2023). A new base of wind turbine noise measurement data and its application for a systematic validation of sound propagation models. *Wind Energy Science*, 8(4), 639–659. https://doi.org/10.5194/wes-8-639-2023. Data: https://doi.org/10.25835/0012136 | Planned test of the solver: ten cases over land with measured losses, modelled losses and model inputs, from 178 m to 535 and 845 m. Their model is also a Crank–Nicolson parabolic equation. | partly (data files not opened) | Data: CC BY-SA 3.0 |
| guillaume2025 | Guillaume, G., Ecotière, D., & Gauvreau, B. (2025). *Acoustic and meteorological long-term measurement dataset from a wind farm monitoring campaign within the PIBE project*. Zenodo. https://doi.org/10.5281/zenodo.15721844 | Planned test across real weather: third-octave levels from 6.3 Hz at five places over land, 325–1400 m from a wind farm, January 2020 to March 2021, with wind and temperature profiles. No sound power, so compare differences between microphones. | partly (description and one file) | GPL-3.0-or-later, as listed on Zenodo |
| bolin2009 | Bolin, K., Boué, M., & Karasalo, I. (2009). Long range sound propagation over a sea surface. *J. Acoust. Soc. Am.*, 126(5), 2191–2197. https://doi.org/10.1121/1.3238236 | Closest match to this project: tones at 80 and 200 Hz to a shore 10 km away across the Kalmar Strait, with weather measured at the same time. | no | Data not found openly |
| konishi2000 | Konishi, K., Tanioku, Y., & Maekawa, Z. (2000). Long time measurement of long range sound propagation over an ocean surface. *Applied Acoustics*, 61(2), 149–172. https://doi.org/10.1016/S0003-682X(00)00009-8 | Long-term measurements over about 5 km of sea. | no | Data not found openly |
| konishi2001 | Konishi, K., & Maekawa, Z. (2001). Interpretation of long term data measured continuously on long range sound propagation over sea surfaces. *Applied Acoustics*, 62(10), 1183–1210. https://doi.org/10.1016/S0003-682X(00)00096-7 | Analysis of long-term measurements over sea. | no | Data not found openly |
| stengrim2026 | Stengrim, M., Arruza, S., Judge, J., Turo, D., & Ryan, T. (2026). Experimental observations of long-range atmospheric acoustics with concurrent meteorological profiling: A systematic review. *Acoustics*, 8(2), 39. https://doi.org/10.3390/acoustics8020039 | Overview of experiments; describes bolin2009 and konishi2000. | partly | not checked |

## Data and software

| Key | Source | Use here | Licence |
|---|---|---|---|
| dmi-harmonie | DMI, [HARMONIE AROME weather model](https://www.dmi.dk/friedata/dokumentation/data/forecast-data-weather-model-harmonie) | Wind and temperature up to 250 m | CC BY 4.0 (through openmeteo) |
| openmeteo | Zippenfenig, P. *Open-Meteo.com Weather API*. https://doi.org/10.5281/zenodo.7970649 | Delivers the DMI model to the browser. Free for non-commercial use, up to 10,000 calls a day. | CC BY 4.0 |
| dma-ais | Danish AIS archive, http://aisdata.ais.dk/ | Position of the test ship: a busy spot in the lane on 15, 16 and 19 December 2026. Average traffic, planned for step 3. | see [DMA](https://www.dma.dk/safety-at-sea/navigational-information/ais-data) |
| geonames | [GeoNames postal codes](https://download.geonames.org/export/zip/), downloaded 2026-12-27 | `site/data/postcodes.json`. The five codes below 1000 were removed: they are not areas, and one had wrong coordinates. | CC BY 4.0 |
| openfreemap | [OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, data from © OpenStreetMap contributors | Background map | ODbL (map data) |
| openseamap | [OpenSeaMap](https://www.openseamap.org/) | Sea marks and traffic lanes | see site |
| maplibre | [MapLibre GL JS](https://maplibre.org/) 6.23.1, copied into `site/vendor/` | Map display | BSD-3-Clause |

## Wanted

Papers only, in order of need.

1. **west1992** and **gilbert1989**: to compare the solver with the published method.
2. Gilbert, K. E., Raspet, R., & Di, X. (1990). Calculation of turbulence effects in an upward-refracting atmosphere. *J. Acoust. Soc. Am.*, 87, 2428–2437. https://doi.org/10.1121/1.399088. For the upwind limit at longer distances.
3. **watanabe1990**, its free-field companion (*J. Low Freq. Noise Vib.*, 9(4), 135–148, https://doi.org/10.1177/026309239000900402) and **kurakata2008**: hearing thresholds.
4. Tanioku, Y., Konishi, K., & Maekawa, Z. (1996). Long time continuous measurement of long range noise propagation over sea. *Inter-Noise 96*, Liverpool. https://doi.org/10.25144/19909 (the publisher's page was dead on 2026-12-27). Measurements over sea to test the model against.
