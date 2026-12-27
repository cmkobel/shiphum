# References

Cite these by key in code comments and documents, for example `[salomons2001]`.

**Read** says how much of the source has been checked for this project: *yes* (the parts used were read), *partly*, or *no* (only the bibliographic details are confirmed, so nothing should rest on it yet).

## Ship noise

| Key | Reference | Use here | Read |
|---|---|---|---|
| genell2024 | Genell, A., Johansson, T., Andersson, C., Glebe, D., & Krång, A. S. (2024). *Ship noise in coastal regions: Final report of the SHIPNOISE project* (Report C 821). IVL Swedish Environmental Research Institute. ISBN 978-91-7883-572-0. [PDF](https://ivl.diva-portal.org/smash/get/diva2:1841207/FULLTEXT01.pdf) | Loudness of the average ship: Figure 29, about 280 passages at 200–300 m, 31.5–200 Hz. Individual ships spread by about ±20 dB. | yes |
| genell2025 | Genell, A., & Gustafson, A. (2025). A source model for airborne noise from ship traffic in fairways. *Forum Acusticum / EuroNoise 2025*, 5593–5599. https://doi.org/10.61782/fa.2025.0036 | Sound power of one ro-ro ferry under way, Table 1. Source height 40 m. | yes |
| johansson2024 | Johansson, T., Andersson, C., Genell, A., Winroth, J., & von Elern, F. (2024). *Noise from ships powered by LNG or electricity and its effects: Final report of the Silent@Sea project* (Report C 809). IVL. ISBN 978-91-7883-558-4. [PDF](https://www.diva-portal.org/smash/get/diva2:1982894/FULLTEXT01.pdf) | Spectra of individual ferries and tankers. Not used yet. | partly |
| fitzgerald2025 | Fitzgerald, C., Ottley, M., & Hancock, T. (2025). New Zealand ship noise management. *Australasian Coasts & Ports 2025*, Adelaide. [PDF](https://marshallday.squarespace.com/s/Coast-and-Ports-2025-New-Zealand-Ship-Noise-Management-2.pdf) | Low-frequency reference level of 108 dB(A) for moored container ships. Cross-check on genell2024. | partly |

## Sound propagation

| Key | Reference | Use here | Read |
|---|---|---|---|
| salomons2001 | Salomons, E. M. (2001). *Computational Atmospheric Acoustics*. Springer. https://doi.org/10.1007/978-94-010-0660-6 | How wind and temperature bend sound; the parabolic equation solver planned for step 2. | no |
| gilbert1989 | Gilbert, K. E., & White, M. J. (1989). Application of the parabolic equation to sound propagation in a refracting atmosphere. *J. Acoust. Soc. Am.*, 85(2), 630–637. https://doi.org/10.1121/1.397587 | Same solver, original paper. | no |
| west1992 | West, M., Gilbert, K., & Sack, R. A. (1992). A tutorial on the parabolic equation (PE) model used for long range sound propagation in the atmosphere. *Applied Acoustics*, 37(1), 31–49. https://doi.org/10.1016/0003-682X(92)90009-H | Same solver, tutorial. | no |
| mcbride1992 | McBride, W. E., Bass, H. E., Raspet, R., & Gilbert, K. E. (1992). Scattering of sound by atmospheric turbulence: Predictions in a refractive shadow zone. *J. Acoust. Soc. Am.*, 91, 1336–1340. https://doi.org/10.1121/1.402462 | How quiet it really gets upwind, where a solver without turbulence goes too low. | no |
| bek995 | *Bekendtgørelse om støj fra vindmøller*, BEK nr. 995 of 26 August 2024. [PDF](https://www.retsinformation.dk/eli/lta/2024/995/pdf) | Table 1.4: sound insulation of Danish houses and air absorption, 10–160 Hz. Equation 1.2.4: a simple formula for sound over sea, for comparison. | yes |

## Hearing

| Key | Reference | Use here | Read |
|---|---|---|---|
| iso226 | ISO 226, *Acoustics: Normal equal-loudness-level contours*. | Average hearing threshold by frequency. | no |
| watanabe1990 | Watanabe, T., & Møller, H. (1990). Low frequency hearing thresholds in pressure field and in free field. *J. Low Freq. Noise Vib.*, 9(3), 106–115. https://doi.org/10.1177/026309239000900303 | Hearing threshold at the lowest frequencies. | no |
| kurakata2008 | Kurakata, K., & Mizunami, T. (2008). The statistical distribution of normal hearing thresholds for low-frequency tones. *J. Low Freq. Noise Vib. Act. Control*, 27(2), 97–104. https://doi.org/10.1260/026309208785844149 | How much people differ from the average threshold. | no |

## Data and software

| Key | Source | Use here | Licence |
|---|---|---|---|
| dmi-harmonie | DMI, [HARMONIE AROME weather model](https://www.dmi.dk/friedata/dokumentation/data/forecast-data-weather-model-harmonie) | Wind and temperature up to 250 m | CC BY 4.0 (through openmeteo) |
| openmeteo | Zippenfenig, P. *Open-Meteo.com Weather API*. https://doi.org/10.5281/zenodo.7970649 | Delivers the DMI model to the browser. Free for non-commercial use, up to 10,000 calls a day. | CC BY 4.0 |
| dma-ais | Danish AIS archive, http://aisdata.ais.dk/ | Ship traffic, planned for step 3 | see [DMA](https://www.dma.dk/safety-at-sea/navigational-information/ais-data) |
| geonames | [GeoNames postal codes](https://download.geonames.org/export/zip/), downloaded 2026-12-27 | `site/data/postcodes.json`. The five codes below 1000 were removed: they are not areas, and one had wrong coordinates. | CC BY 4.0 |
| openfreemap | [OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, data from © OpenStreetMap contributors | Background map | ODbL (map data) |
| openseamap | [OpenSeaMap](https://www.openseamap.org/) | Sea marks and traffic lanes | see site |
| maplibre | [MapLibre GL JS](https://maplibre.org/) 6.23.1, copied into `site/vendor/` | Map display | BSD-3-Clause |

## Wanted

In order of need. The first two block step 2.

1. **salomons2001**: the chapters on refraction and turbulence, and the appendix on the Crank–Nicolson parabolic equation.
2. **iso226**, newest edition: the threshold column of the table, 20–200 Hz.
3. **mcbride1992**
4. **west1992** or **gilbert1989**
5. **watanabe1990** and **kurakata2008**
6. Tanioku, Y., Konishi, K., & Maekawa, Z. (1996). Long time continuous measurement of long range noise propagation over sea. *Inter-Noise 96*, Liverpool. https://doi.org/10.25144/19909 (the publisher's page was dead on 2026-12-27). Measurements over sea to test the model against.
