# Weather data source for the Renderer

Research for issue #5. Checked on 2026-12-30 against provider documentation, Open-Meteo's source code and live requests for central Szczecin (53.43, 14.55).

## Recommendation

**Use the Open-Meteo Forecast API with its default model selection (no `models` parameter).** One keyless request returns every field on the Screen, including sunrise, sunset and moon phase, so no astronomy library is needed.

- For Szczecin the default uses DWD's ICON-D2 (about 2 km, new run every 3 hours) for roughly the first two days, then coarser ICON models.
- Do not pin `models=icon_seamless`: the forecast is the same but UV comes back empty.
- MET Norway is a good second choice, not needed at first. IMGW is unsuitable as the main source.

Example request (tested, HTTP 200, no empty values, about 6 KB):

```
https://api.open-meteo.com/v1/forecast
  ?latitude=53.43&longitude=14.55
  &timezone=Europe/Warsaw&timeformat=unixtime
  &past_days=1&forecast_days=4
  &current=temperature_2m,weather_code,is_day
  &hourly=temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,weather_code
  &daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant,wind_gusts_10m_max,uv_index_max,sunrise,sunset,moon_phase
```

Join it into one line, and replace the test coordinates with the real location in the Renderer's configuration. Defaults are already °C, km/h and mm. `past_days=1` is there only to name the moon phase (see below); in `daily`, index 0 is therefore yesterday, 1 is today and 2 to 4 are the day cards.

## Field comparison

"Live" means seen in a test response for Szczecin.

| Needed | Open-Meteo (default) | MET Norway Locationforecast 2.0 `complete` | IMGW public data |
|---|---|---|---|
| Current temperature | `current.temperature_2m`, model value (live) | First time step, model value (live) | `synop`: measured at the Szczecin station (live) |
| Current condition | `current.weather_code`, WMO code (live) | `symbol_code` for the next hour (live) | Not in `synop` |
| Daily high/low | `temperature_2m_max` / `_min` (live) | Must be computed from time steps | Only by processing GRIB files |
| Max gusts today | `wind_gusts_10m_max` (live) | Compute from `wind_speed_of_gust`; live for 56 of 86 steps | In GRIB |
| Max UV today | `uv_index_max`, includes cloud (live) | Clear-sky UV only; live for 56 of 86 steps | Not found |
| Hourly temperature | Yes (live) | Yes, for about 2.5 days (live) | In GRIB |
| Hourly rain amount | `precipitation` (live) | `precipitation_amount`, about 2.5 days (live) | In GRIB, as an accumulated total |
| Hourly wind | Speed and direction (live) | Yes, in m/s (live) | In GRIB |
| Three further days | Daily values (live) | Compute; 6-hour steps after about 2.5 days | COSMO forecast is only 60 hours |
| Rain chance | `precipitation_probability_max` (live) | `probability_of_precipitation` (live) | Not found |
| Sunrise, sunset | Same request (live) | Separate Sunrise 3.0 request (live) | Not found |
| Moon phase | Same request, 0 to 1 (live) | Separate Sunrise 3.0 request, degrees (live) | Not found |
| Key | None | None, but contact details required | None |
| Format | JSON | JSON | JSON for observations, GRIB1 for forecasts |

## Models for north-west Poland

| Model | Grid | New run | Length | Reaches Szczecin? |
|---|---|---|---|---|
| ICON-D2 (DWD) | 2.2 km per [DWD][dwd], 2.1 km per [Open-Meteo][om-dwd] | every 3 h | 48 h | Yes, confirmed live |
| ICON-EU (DWD) | 6.5 km | every 3 h | 120 h, or 51 h for the 03/09/15/21 UTC runs | Yes |
| ICON global (DWD) | 13 km | every 6 h | 180 h, or 120 h for the 06/18 UTC runs | Yes |
| MET Norway short range (MEPS) | 2.5 km | hourly updates | about 60 h | Appears so, see below |
| MET Norway medium range (ECMWF) | about 9 km | twice daily in the Nordic area | to day 10 | Yes |
| IMGW COSMO 2k8 files | see below | 4 runs a day | 60 h | Not decoded or checked |

Sources: [DWD forecast data][dwd], [Open-Meteo DWD page][om-dwd], [MET Norway data model][met-model], [IMGW COSMO readme][cosmo].

**ICON-D2 coverage.** DWD describes the domain as Germany, Benelux, Switzerland, Austria and [parts of neighbouring countries][dwd], which does not settle Szczecin. A live request with `models=icon_d2` did: it returned 59 hourly values from midnight, then nulls. The default response had the same grid point and the same daily values for the first two days, then matched ICON-EU.

**How the default is built.** In [Open-Meteo's code][om-best], where ICON-D2 is available the order from highest priority is ICON-D2 rapid update (if available), ICON-D2, ICON-EU, ICON global, ECMWF IFS HRES, GFS. Missing fields are filled from lower in the list. A code comment warns that this choice [may change over time][om-change].

**Freshness.** At about 12:15 UTC, Open-Meteo's metadata showed the 09 UTC ICON-D2 run, available from 10:17 UTC. A 2-hourly Update will therefore sometimes redraw the same model run, which is expected.

**MET Norway.** It says the Nordic area is [updated hourly and elsewhere every 6 hours][met-faq], without publishing a boundary. The Szczecin response contained gusts, UV and rain probability, while the same request for Kraków had no gusts or probability. From this I infer that Szczecin gets the 2.5 km Nordic product.

## Provider details

### Open-Meteo

- **Key and limits:** no key on the free tier. Limits are [10,000 calls a day, 5,000 an hour, 600 a minute][om-terms]. Large requests [count as more than one][om-pricing]; the example's response header reported a cost of 1.9. Eight Updates a day is about 15 calls.
- **Use:** free for [non-commercial use][om-terms]. A private home display fits that.
- **Licence:** [CC BY 4.0][om-licence]. Credit is required, and the page asks for a link next to displayed data. A Kindle image cannot carry a working link, so print a small "Dane: Open-Meteo.com (CC BY 4.0)" on the Screen.
- **Reliability:** [no uptime guarantee][om-terms] on the free tier.
- **Privacy:** server logs [may contain coordinates and are deleted after 90 days][om-terms].

### MET Norway

- **Key and limits:** no key, but the User-Agent [must identify the application and include contact details][met-tos], or access may be blocked. My generic User-Agent worked in testing, which does not make it compliant. Using this source means the user must choose a contact to supply.
- Stay [under 20 requests a second][met-tos], do not repeat a request before its `Expires` time, use `If-Modified-Since`, and send at most 4 decimals. A conditional request correctly returned 304.
- **Licence:** [NLOD 2.0 and CC BY 4.0][met-licence], with credit to MET Norway. No delivery guarantee.
- **Against it as first choice:** contact details, separate sun and moon requests, daily values to compute, and UV that ignores cloud.

### IMGW

- **What the API offers:** [current observations, warnings and file products][imgw-api], with no key. I found no ready-made point forecast in the documented API.
- **Forecast files:** the [product list][imgw-products] has COSMO model output in GRIB1. At 12:15 UTC on 30 December the newest run listed was 12 UTC on 29 December, about 24 hours old. The product is named "2k8", but its [readme][cosmo] gives a grid of 0.0625°, about 7 km.
- **Terms:** [free for private use][imgw-terms], with the credit „Źródłem pochodzenia danych jest Instytut Meteorologii i Gospodarki Wodnej – Państwowy Instytut Badawczy” and a statement if the data were processed. I found no published request limit.
- **Possible extra:** the [station reading][imgw-synop] is a real measurement. It showed 8.7 °C at 11 UTC, against Open-Meteo's 8.8 °C at 12 UTC. One reading says nothing about general accuracy.

## Sunrise, sunset and moon phase

Use Open-Meteo's `sunrise`, `sunset` and `moon_phase`. The [docs][om-docs] list the moon fields without defining them, so I read the code: [phase is computed for 12:00 local time][om-moon] as a fraction of the cycle, where 0 is new, 0.25 first quarter, 0.5 full and 0.75 last quarter.

- Open-Meteo and [MET Norway's Sunrise service][met-sun] agreed for 30 December: sunrise 08:17, sunset 15:51.
- MET Norway gave the moon as 259.86° (0.722 of a cycle), against Open-Meteo's 0.739. Its [format page][met-moon] defines 0° as new and 180° as full. The gap probably reflects a different time of day, which I did not confirm.

**Naming the phase.** New, quarters and full are moments, so give the name to the day containing that moment and use the in-between names otherwise:

1. Take the phase for yesterday, today and tomorrow, allowing for the wrap from 1 to 0.
2. Today runs from halfway between yesterday and today to halfway between today and tomorrow.
3. If 0, 0.25, 0.5, 0.75 or 1 falls in that range, use its name. Otherwise use waxing crescent, waxing gibbous, waning gibbous or waning crescent, according to the quarter.

Over 30 days this rule put all four events on the dates given by the [US Naval Observatory][usno]: 17, 24 and 30 December and 7 January, in Polish time.

**Library alternative.** If the source ever lacks these fields, Python's [Astral][astral] (Apache 2.0) computes sunrise, sunset and a [moon phase from 0 to 27.99][astral-doc]. Its latest release is from 2022. I did not run it.

## Things the Renderer must handle

- **"Current" is a forecast value**, not a measurement. It is based on [15-minute model data][om-docs].
- **Rain bars cover the preceding hour.** The value stamped 14:00 is rain from [13:00 to 14:00][om-docs].
- **Rain chance** is the highest hourly chance of [more than 0.1 mm][om-docs], not the chance of rain at some point in the day.
- **Daily icon** is the [most severe][om-docs] condition of the day, so one wet hour gives a rain icon. Rain codes also appeared for hours showing 0.0 mm.
- **Daily maxima cover the whole calendar day**, including hours already past.
- **UV comes from GFS**, a different model. Pinning any ICON variant or `ecmwf_ifs025` returned null UV.
- **Clock changes:** the UTC offset is [fixed for the whole response][om-docs]. The example uses `unixtime`; convert each timestamp to Europe/Warsaw rather than adding the returned offset.
- **Failures:** keep the last good response and its Update time, so the Screen can become Stale rather than blank.

## Open questions

1. **Accuracy is untested.** I compared coverage and resolution, not forecast skill. Logging Open-Meteo, MET Norway and the IMGW station for a few weeks would answer this.
2. **MET Norway fallback:** is it worth supplying contact details and handling a second format? I suggest waiting to see whether outages matter.
3. **Station temperature:** should the large current temperature be the IMGW measurement? It is hourly and not from Warszewo, so I suggest the model value.
4. **Gusts and UV after midday:** show the full-day maximum, or only what remains? The latter needs hourly gusts and UV added to the request.
5. **Not verified:** whether ICON-D2 rapid update covers Szczecin, IMGW's normal publishing delay (one check only), and the deployed Open-Meteo version matching the source I read.

[dwd]: https://www.dwd.de/EN/ourservices/nwp_forecast_data/nwp_forecast_data.html
[om-dwd]: https://open-meteo.com/en/docs/dwd-api
[om-docs]: https://open-meteo.com/en/docs
[om-terms]: https://open-meteo.com/en/terms
[om-pricing]: https://open-meteo.com/en/pricing
[om-licence]: https://open-meteo.com/en/licence
[om-best]: https://github.com/open-meteo/open-meteo/blob/cb8253f6b00bbf22edcbca460421ab85a434cae3/Sources/App/Controllers/ForecastapiController.swift#L2052
[om-change]: https://github.com/open-meteo/open-meteo/blob/cb8253f6b00bbf22edcbca460421ab85a434cae3/Sources/App/Controllers/ForecastapiController.swift#L1993
[om-moon]: https://github.com/open-meteo/open-meteo/blob/cb8253f6b00bbf22edcbca460421ab85a434cae3/Sources/App/Helper/Solar/Moon.swift#L196
[met-model]: https://docs.api.met.no/doc/locationforecast/datamodel
[met-faq]: https://docs.api.met.no/doc/locationforecast/FAQ
[met-tos]: https://api.met.no/doc/TermsOfService
[met-licence]: https://docs.api.met.no/doc/License
[met-sun]: https://api.met.no/weatherapi/sunrise/3.0/documentation
[met-moon]: https://docs.api.met.no/doc/formats/SunriseJSON
[imgw-api]: https://danepubliczne.imgw.pl/apiinfo
[imgw-products]: https://danepubliczne.imgw.pl/api/data/product
[imgw-terms]: https://danepubliczne.imgw.pl/regulations
[imgw-synop]: https://danepubliczne.imgw.pl/api/data/synop/station/szczecin
[cosmo]: https://danepubliczne.imgw.pl/pl/datastore/getfiledown/Oper/COSMO/COSMO_HVD_12/00/readme.txt
[usno]: https://aa.usno.navy.mil/api/moon/phases/date?date=2026-12-10&nump=6
[astral]: https://pypi.org/project/astral/
[astral-doc]: https://sffjunkie.github.io/astral/
