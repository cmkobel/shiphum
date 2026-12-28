# References

Cite these by key in code comments and documents, for example `[salomons2001]`.

**Read** says how much of the source has been checked for this project: *yes* (the parts used were read), *partly*, or *no* (only the bibliographic details are confirmed, so nothing should rest on it yet).

## Ship noise

| Key | Reference | Use here | Read |
|---|---|---|---|
| genell2024 | Genell, A., Johansson, T., Andersson, C., Glebe, D., & Krång, A. S. (2024). *Ship noise in coastal regions: Final report of the SHIPNOISE project* (Report C 821). IVL Swedish Environmental Research Institute. ISBN 978-91-7883-572-0. [PDF](https://www.diva-portal.org/smash/get/diva2:1841207/FULLTEXT01.pdf) | Loudness of the average ship and the spread between ships: Figure 29, 288 passages at 200–300 m, read from the pixels of the chart. | yes |
| genell2025 | Genell, A., & Gustafson, A. (2025). A source model for airborne noise from ship traffic in fairways. *Forum Acusticum / EuroNoise 2025*, 5593–5599. https://doi.org/10.61782/fa.2025.0036 | Sound power of one ro-ro ferry under way, Table 1. Source height 40 m. | yes |
| johansson2024 | Johansson, T., Andersson, C., Genell, A., Winroth, J., & von Elern, F. (2024). *Noise from ships powered by LNG or electricity and its effects: Final report of the Silent@Sea project* (Report C 809). IVL. ISBN 978-91-7883-558-4. [PDF](https://www.diva-portal.org/smash/get/diva2:1982894/FULLTEXT01.pdf) | Spectra of individual ferries and tankers. Not used yet. | partly |
| fitzgerald2025 | Fitzgerald, C., Ottley, M., & Hancock, T. (2025). New Zealand ship noise management. *Australasian Coasts & Ports 2025*, Adelaide. [PDF](https://marshallday.squarespace.com/s/Coast-and-Ports-2025-New-Zealand-Ship-Noise-Management-2.pdf) | Low-frequency reference level of 108 dB(A) for moored container ships. Cross-check on genell2024. | partly |
| bernardini2025 | Bernardini, M., & Fredianelli, L. (2025). *Dataset of airborne sound power levels and third octave band spectra of passenger ships across different operational phases in the port of Split*. Zenodo. https://doi.org/10.5281/zenodo.18047028 (CC BY 4.0) | Possible cross-check for ferries, including at berth. Plots only. Not used yet. | partly (description only) |
| fredianelli2026 | Fredianelli, L., & Bassetti, E. (2026). *One-third-octave-band sound power spectra for passenger ships in transit in the Port of Split*. Zenodo. https://doi.org/10.5281/zenodo.25518473 (CC BY 4.0) | Possible cross-check for ferries under way: 173 passages, 20 Hz–8 kHz, as sound power per metre of route. Plots only. Not used yet. | partly (description only) |

## Sound propagation

| Key | Reference | Use here | Read |
|---|---|---|---|
| salomons2001 | Salomons, E. M. (2001). *Computational Atmospheric Acoustics*. Springer. https://doi.org/10.1007/978-94-010-0660-6 | Textbook on the method in `site/js/pe.js` (Appendix G). Appendix J covers turbulence in the same method, which could replace the fixed upwind limit. | no |
| gilbert1989 | Gilbert, K. E., & White, M. J. (1989). Application of the parabolic equation to sound propagation in a refracting atmosphere. *J. Acoust. Soc. Am.*, 85(2), 630–637. https://doi.org/10.1121/1.397587 | Method in `site/js/pe.js`. Figure 3 is a test case for the solver, read by eye. Impedance of farmland from a flow resistivity of 200 cgs rayls (formula by Delany and Bazley). | partly |
| west1992 | West, M., Gilbert, K., & Sack, R. A. (1992). A tutorial on the parabolic equation (PE) model used for long range sound propagation in the atmosphere. *Applied Acoustics*, 37(1), 31–49. https://doi.org/10.1016/0003-682X(92)90009-H | Same method: Crank–Nicolson steps, wide-angle form, impedance ground, absorbing top layer. | partly |
| mcbride1992 | McBride, W. E., Bass, H. E., Raspet, R., & Gilbert, K. E. (1992). Scattering of sound by atmospheric turbulence: Predictions in a refractive shadow zone. *J. Acoust. Soc. Am.*, 91, 1336–1340. https://doi.org/10.1121/1.402462 | Upwind limit: Figure 7, measured levels at 230 m, 250 Hz and 2 m height, about 25 dB below a hard surface without refraction. Used far outside that range. | yes |
| gilbert1990 | Gilbert, K. E., Raspet, R., & Di, X. (1990). Calculation of turbulence effects in an upward-refracting atmosphere. *J. Acoust. Soc. Am.*, 87(6), 2428–2437. https://doi.org/10.1121/1.399088 | Upwind limit: beyond a few hundred metres the level settles at 15 dB (crosswind) to 25 dB (upwind) below free field, up to 1.4 km and at 300–1200 Hz. The introduction explains how wind and temperature bend sound. | yes |
| bek995 | *Bekendtgørelse om støj fra vindmøller*, BEK nr. 995 of 26 August 2024. [PDF](https://www.retsinformation.dk/eli/lta/2024/995/pdf) | Table 1.1: roughness of farmland, 0.05 m. Table 1.4: sound insulation of Danish houses and air absorption at 10 °C and 80 % humidity. Equation 1.2.4: a simple formula for sound over sea, for comparison. | yes |

## Hearing

| Key | Reference | Use here | Read |
|---|---|---|---|
| iso226 | ISO 226, *Acoustics: Normal equal-loudness-level contours*. | Not used. The measured values in watanabe1990 are used instead. | no |
| moller2004 | Møller, H., & Pedersen, C. S. (2004). Hearing at low and infrasonic frequencies. *Noise & Health*, 6(23), 37–57. [PDF](https://vbn.aau.dk/ws/portalfiles/portal/89856984/Moeller_and_Pedersen_2004.pdf) | People differ by about 5 dB (one standard deviation). A few hear low frequencies about 20 dB better than average. | partly |
| suzuki2024 | Suzuki, Y., Takeshima, H., & Kurakata, K. (2024). Revision of ISO 226 “Normal Equal-Loudness-Level Contours” from 2003 to 2023 edition: The background and results. *Acoust. Sci. & Tech.*, 45(1), 1–8. https://doi.org/10.1250/ast.e23.66 | The 2003 and 2023 editions differ by at most 0.6 dB. | partly |
| watanabe1990 | Watanabe, T., & Møller, H. (1990). Hearing thresholds and equal loudness contours in free field at frequencies below 1 kHz. *J. Low Freq. Noise Vib.*, 9(4), 135–148. https://doi.org/10.1177/026309239000900402 | Hearing threshold, Table I: 60.3, 38.4 and 24.7 dB at 31.5, 63 and 125 Hz. Standard deviation between 12 people: 6 to 7 dB. | partly |
| kurakata2005 | Kurakata, K., Mizunami, T., Matsushita, K., & Ashihara, K. (2005). Statistical distribution of normal hearing thresholds under free-field listening conditions. *Acoust. Sci. & Tech.*, 26(5), 440–446. https://doi.org/10.1250/ast.26.440 | How much people differ, Table 3: a standard deviation of 7.4, 5.3 and 4.2 dB at 31.5, 63 and 125 Hz (47, 118 and 179 young people with normal hearing). | partly |
| kurakata2008 | Kurakata, K., & Mizunami, T. (2008). The statistical distribution of normal hearing thresholds for low-frequency tones. *J. Low Freq. Noise Vib. Act. Control*, 27(2), 97–104. https://doi.org/10.1260/026309208785844149 | How much people differ at 50 Hz and below, Table II: a standard deviation of 6.3 dB at 31.5 Hz (12 people) and 6.2 dB at 50 Hz (147 people), normally distributed. At 50 Hz, 5 in 100 people hear 10 dB below the average threshold. | yes |

## Measurements to test the model against

None of these is a recording of ship hum on land across several kilometres of sea. No open data of that kind was found on 2026-12-27. Nothing here is used in the code yet.

| Key | Reference | Use here | Read | Licence |
|---|---|---|---|---|
| koenecke2023 | Könecke, S., Hörmeyer, J., Bohne, T., & Rolfes, R. (2023). A new base of wind turbine noise measurement data and its application for a systematic validation of sound propagation models. *Wind Energy Science*, 8(4), 639–659. https://doi.org/10.5194/wes-8-639-2023. Data: https://doi.org/10.25835/0012136 | Planned test of the solver: ten cases over land with measured losses, modelled losses and model inputs, from 178 m to 535 and 845 m. Their model is also a Crank–Nicolson parabolic equation. | partly (data files not opened) | Data: CC BY-SA 3.0 |
| guillaume2025 | Guillaume, G., Ecotière, D., & Gauvreau, B. (2025). *Acoustic and meteorological long-term measurement dataset from a wind farm monitoring campaign within the PIBE project*. Zenodo. https://doi.org/10.5281/zenodo.15721844 | Planned test across real weather: third-octave levels from 6.3 Hz at five places over land, 325–1400 m from a wind farm, January 2020 to March 2021, with wind and temperature profiles. No sound power, so compare differences between microphones. | partly (description and one file) | GPL-3.0-or-later, as listed on Zenodo |
| bolin2009 | Bolin, K., Boué, M., & Karasalo, I. (2009). Long range sound propagation over a sea surface. *J. Acoust. Soc. Am.*, 126(5), 2191–2197. https://doi.org/10.1121/1.3238236 | Closest match to this project: tones at 80 and 200 Hz to a shore 10 km away across the Kalmar Strait, with weather measured at the same time. Their model fitted 80 Hz only with nearly hard ground (4 × 10⁵ cgs rayls), and 200 and 400 Hz with 200: the reason for the ground choice on the site. Sound speed (Figure 4) and calculated losses (Figures 6 and 10) are read from the charts for `tools/check_kalmar.mjs`. The 80 Hz losses are 9 to 13 dB lower than in boue2007, by the formula given there. | yes | Copyrighted. Only values read from the charts are used |
| boue2007 | Boué, M. (2007). *Long-range sound propagation over the sea with application to wind turbine noise* (TRITA-AVE 2007:22). KTH, Stockholm. [PDF](https://www.osti.gov/etdeweb/servlets/purl/20949474) | The report behind bolin2009. Appendix 3 lists every measurement in June 2005 and June 2006 with time, wind and loss, used in `tools/check_kalmar.mjs`. Appendix 2 has wind profiles, not used yet. | partly | OSTI: commercial reproduction prohibited |
| konishi2000 | Konishi, K., Tanioku, Y., & Maekawa, Z. (2000). Long time measurement of long range sound propagation over an ocean surface. *Applied Acoustics*, 61(2), 149–172. https://doi.org/10.1016/S0003-682X(00)00009-8 | Hourly measurements for 14 months over about 5 km of sea, 250–1000 Hz. The loss varies by 50 dB or more within a day. | partly | Data not found openly |
| konishi2001 | Konishi, K., & Maekawa, Z. (2001). Interpretation of long term data measured continuously on long range sound propagation over sea surfaces. *Applied Acoustics*, 62(10), 1183–1210. https://doi.org/10.1016/S0003-682X(00)00096-7 | Analysis of konishi2000. **Speaks against forecasting from weather:** no measured weather quantity could predict the loss, and downwind was not louder. The temperature difference between 100 and 10 m had the clearest relation. The authors blame weather stations placed away from the sound path, and turbulence. | partly | Data not found openly |
| stengrim2026 | Stengrim, M., Arruza, S., Judge, J., Turo, D., & Ryan, T. (2026). Experimental observations of long-range atmospheric acoustics with concurrent meteorological profiling: A systematic review. *Acoustics*, 8(2), 39. https://doi.org/10.3390/acoustics8020039 | Overview of experiments; describes bolin2009 and konishi2000. | partly | not checked |

## Data and software

| Key | Source | Use here | Licence |
|---|---|---|---|
| dmi-harmonie | DMI, [HARMONIE AROME weather model](https://www.dmi.dk/friedata/dokumentation/data/forecast-data-weather-model-harmonie) | Wind and temperature up to 250 m | CC BY 4.0 (through openmeteo) |
| openmeteo | Zippenfenig, P. *Open-Meteo.com Weather API*. https://doi.org/10.5281/zenodo.7970649 | Delivers the DMI model to the browser, and [past forecasts](https://open-meteo.com/en/docs/historical-forecast-api) from 28 June 2024 to `tools/predict.mjs`. Free for non-commercial use, up to 10,000 calls a day. | CC BY 4.0 |
| dma-ais | Danish AIS archive, http://aisdata.ais.dk/ | `site/data/traffic.json`: average number of ships per cell on 12 days in 2026. The test ship starts at the busiest cell near the area. | see [DMA](https://www.dma.dk/safety-at-sea/navigational-information/ais-data) |
| geonames | [GeoNames postal codes](https://download.geonames.org/export/zip/), downloaded 2026-12-27 | `site/data/postcodes.json`. The five codes below 1000 were removed: they are not areas, and one had wrong coordinates. | CC BY 4.0 |
| naturalearth | [Natural Earth](https://www.naturalearthdata.com/) 1:10m land and minor islands, version 5.1.2 | `site/data/land.json`: land or sea on a 1 km grid. Small islands such as Endelave and Tunø are missing. | public domain |
| openfreemap | [OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, data from © OpenStreetMap contributors | Background map | ODbL (map data) |
| openseamap | [OpenSeaMap](https://www.openseamap.org/) | Sea marks and traffic lanes | see site |
| maplibre | [MapLibre GL JS](https://maplibre.org/) 6.23.1, copied into `site/vendor/` | Map display | BSD-3-Clause |

## Wanted

Papers to ask the user for, in order of need. None right now.

Not needed: Tanioku, Konishi and Maekawa (1996), *Inter-Noise 96*. It is an early report on the 14-month measurements over 5 km of sea that konishi2000 describes in full.
