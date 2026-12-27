## v1.3.89

- New optional sensors (#68): `battery_current`, `grid_current`, `pv_current` / `pv_current2` / `pv_current3` (A) and `battery_cycles`. Each one is shown only when set, next to the voltage or temperature of the same node, and is hidden with `detail: essential` or `normal` like the voltages

## v1.3.88

**Fixes**

- Sections view: the card takes the height it needs. It always reserved 10 rows, which left a gap under it on phones and hid part of the next card when both charts were on. Rows set in the layout options still win
- Huawei preset: grid export was shown as import. Fronius preset: battery discharge was shown as charging, and the home was dimmed with 0% self-sufficiency. Cards that use another sensor there, or that set the polarity themselves, do not change
- SolarEdge preset: the home showed the inverter's AC output. It is now that output plus the grid, with the new option `inverter_power` (for any inverter without a home consumption sensor)
- Values no longer count backwards for a moment when another sensor updates
- Trend arrows show the last change of their own value: they all pointed up on load and went flat whenever another sensor changed
- Energy chart: scales of 10 kW and more keep their first digit, and the header fits on phones with all its values
- Overlaps: indoor temperature on the home value, arrows of the extra consumers on the home label, long names of extra consumers
- Chart history: after an error it is read again after 30 seconds instead of 5 minutes
- iPhone and Safari: the level next to the battery time sits on the same line as the time
- Editor: the options wrap to the width of the window. The field "Power unit" is now "Sensor power unit", which is what it sets

**Faster**

- Flows are moved by the browser's compositor: in a test without a graphics card the card went from 26% to 7% of a processor core. They also no longer jump when the power changes
- Chart history starts from Home Assistant's 5-minute statistics: 50 KB instead of 664 KB in a test with sensors that update every 5 seconds
- Editor: entity fields suggest the matching sensors as you type

**Look**

- The battery percentage stays readable when the battery is idle
- Bigger secondary texts on phones and narrow cards
- Light theme: darker colours on the light background and a softer shadow
- Solar forecast drawn as a smooth curve
- Exporting to the grid is blue in the diagram too, as in the chart (`export` in `colors:` changes it)
- Soft glow behind each node that follows its power (`glow: false` turns it off)
- Grid energy with costs is split over two lines, import and export

## v1.3.87

- Power figures no longer shift sideways as digits change: the fixed-width digits setting was ignored because of a typo in the style
- EV on the grid side (`ev_position: upstream_bus`): the grid icon and value follow the main meter shown, so they no longer dim while the EV charges only from the grid
- Chart history: small negative solar readings at night count as zero instead of production
- Chart history with MPPT2 / MPPT3: a time slot keeps the other strings when MPPT1 has no data yet
- Chart header: a daily sensor that exists in Home Assistant but is unavailable shows `--`, as under the nodes, instead of the kWh from the history
- Chart history without a `load` sensor: a separate charger (`charger_ac_power`) is taken off the home as in the live value
- `backup_in_load: false`: backup loads now count in the energy source frame and self-sufficiency
- Chart legend: lines hidden on one card no longer hide on other cards of the dashboard
- Editor: new field for the backup loads icon (`backup_icon`)
- Card picker description lists Solis

## v1.3.86

- HACS now installs the minified file attached to each release, as v1.3.85 meant to: the `content_in_root` setting in `hacs.json` made HACS skip the release files and take the readable source
- Backup loads (`backup_power`): the trend arrow next to the home value follows the value shown (it used the total load, so it sat in the wrong place and showed the total's trend)
- Daily energy under the nodes: when a daily sensor is not set or not found in Home Assistant, today's energy comes from the chart history, as in the chart header; with neither, the line is left out instead of showing `--`. A sensor that exists but is unavailable still shows `--`
- Language on automatic: the card is drawn once on load instead of twice (first in English, then in your language)
- Less animation work, for wall tablets: nodes that are not set no longer carry hidden chevrons, and the chevrons of idle flows stop (with the default `flow_speed: proportional`). A basic card with the grid idle runs 45 animations instead of 124
- `animations: off`: no flow, LED or weather animations, whatever the system motion setting (also in the editor)
- `colors:` `solar` also sets the charging green (battery fill while charging, EV pill, time to full); the time to reserve uses the battery colour and the inverter's grid bar the colours of the grid status dot. Default colours unchanged
- 999.6 W reads 1.0 kW instead of 1000 W
- Releases: the notes shown in HACS come from this changelog

## v1.3.85

- Smaller download: releases now carry a minified card file (about 13% less to load), which HACS installs instead of the readable source
- Resizing (rotating the phone, opening the sidebar) redraws the charts and the frame at most once per frame, and only when the card size really changed
- Chart history is read over Home Assistant's open websocket instead of a separate HTTP request every 5 minutes

## v1.3.84

- Grid node: new default icon, a power plant with a striped chimney (`grid_icon` still overrides it)

## v1.3.83

- `grid_meter_polarity` (#58): sign of the main meter sensor, set apart from `grid_polarity` for when the two sensors use opposite signs. Empty keeps following `grid_polarity`

## v1.3.82

- EV charger on the grid side (#58): with `ev_position: upstream_bus` the EV hangs from a junction on the grid line, between the main meter and the inverter, instead of from the home. The EV line splits into what comes from the inverter (green) and from the grid (red). `grid` stays the inverter's grid port; the grid node shows the main meter, taken from the new `grid_meter` sensor or worked out as `grid` + EV. Default `inverter` keeps the layout as it was
- EV node: bigger car, with its values closer under it and the power in the text colour, in both positions

## v1.3.81

- Numbers use tabular figures, so live values no longer shift sideways as their digits change
- Energy chart header: import and export get the same `▾` / `▴` arrows as the grid node (export no longer shows `−`), so they read apart without relying on colour

## v1.3.80

- Energy chart: grid export is drawn below the zero line in the grid colour, import stays above it in red; the scale grows down only when there is export (#52)
- Energy chart header: today's export is shown next to the import (from `daily_export`, or from the grid history when it is not set); hovering an export moment shows `−` and the export power
- Sections view: when you set the rows by hand in the layout options (`grid_options: rows`), the card fills its grid cell and the diagram, flows included, scales to fit it, keeping its proportions and centred (#53)
- Backup / EPS loads (`backup_power`): a node of their own with a flow straight from the inverter. When the `load` sensor already includes them (`backup_in_load`, default `true`, also in the editor) the home shows the rest, so home + backup = total consumption (#22)

## v1.3.79

- Visual editor: after switching to the code editor and back, changes were no longer saved; fixed
- Auto-detect now also works on a brand preset: a preset sensor that does not exist in your Home Assistant is replaced by the one found (before, it only filled empty fields, so it did nothing outside the Custom preset)
- A card added from the card picker starts from the sensors found in your Home Assistant (the brand whose sensors exist, else the power sensors it can find) instead of always the Deye defaults
- `load` is optional: when it is left empty the home consumption is calculated (solar + grid + battery), live and in the energy chart
- Numbers follow your Home Assistant number format (`1,5 kW` with a decimal comma); a cost with a currency code reads `1,23 EUR` instead of `EUR1.23`
- `colors:` now also reaches the inverter LEDs, the grid status dot and the home line in reduced motion
- A slightly negative solar reading at night (inverter standby) shows `0 W` instead of its absolute value
- Charts: at midnight yesterday's curves are cleared at once instead of staying up to 5 minutes
- Editor: every option label and choice is translated in all 9 languages
- Releases: the tag is checked against the card version and the tests run before a release is created

## v1.3.78

- Light themes: the battery percentage over the empty part of the battery and the inverter name were drawn in fixed white and could not be read on a light background; they now follow the theme's text colour (#42)
- New `colors:` option to change the card's colours from YAML without card-mod: `solar`, `battery`, `grid`, `load`, `text`, `text_secondary`, `background` (any CSS colour; colours left out keep their default)

## v1.3.77

- Fixed text in the diagram flickering between two heights in Chrome and Edge on Windows (#20): text is now drawn with geometric precision and the diagram is no longer forced onto its own compositing layer

## v1.3.76

- Custom icons (#44): new options `grid_icon`, `load_icon` and `inverter_icon`, and `extra1_icon` … `extra6_icon` now also take a custom value. Use any Home Assistant icon (`mdi:transmission-tower`, `mdi:home`, …), drawn in the node's colour, or an image (`/local/icons/house.png`). Empty keeps the card's own icons

## v1.3.75

- Up to 3 more extra consumers below the home (#28, #17): `extra4_power` … `extra6_power` with `_name` and `_icon`, branching down from the home the same way 1–3 branch up. One is drawn straight down, two left and right, three left / centre / right; when the EV node is set it keeps the centre and the extras use left and right
- New `car` icon for the extra consumers (e.g. several EV chargers); extras 4–6 default to it

## v1.3.74

- Separate AC/DC battery charger (#21): new options `charger_ac_power` and `charger_dc_power` (optional) add a charger node under the grid, with flows grid → charger → battery, AC power, and DC power with efficiency when the DC sensor is set
- When the battery power sensor already includes the charger (shunt / BMS, the usual case on Victron), the charger's share is taken off the inverter ↔ battery line so it shows only the inverter; set `charger_in_battery: false` if the battery sensor measures the inverter only

## v1.3.73

- New option `show_solar: false` (editor: Solar / PV → Hidden) for installations without a PV system: the solar node, its flow line and the self-sufficiency badge are removed, the top of the card is cropped so it becomes shorter, the solar line and forecast leave the energy chart, and the energy source frame only shows battery and grid. The weather and price pills move down next to the grid node (#23)

## v1.3.72

- The visual editor now writes only the options you changed to the YAML instead of every option (everything else keeps coming from the brand preset, so preset updates reach the card); a config saved by an older version is shortened on the next edit without changing the card, and new cards start from `preset: deye` only
- Choosing a detail level in the editor now updates the chart and frame selects right away, and a later edit no longer undoes it
- Editing a field no longer redraws the whole editor form (focus is kept)
- Daily energy sensors in Wh, MWh or GWh are converted to kWh, in the card and in the chart headers (a Wh sensor used to show e.g. `10500.0 kWh`)
- Editor: entity labels are now translated to Swedish, and the electricity price and extra consumer fields are translated in every language
- `font_size` is read as a number only, and numeric options are escaped in the editor like the text ones
- Loading the card twice (e.g. the HACS resource plus a manual `/local` copy) no longer throws "name has already been used"
- Solis is listed under `negative` = charging in the editor and the README, matching its preset
- Removed leftovers of the old 24 h sparklines (styles, labels and the unused `sparkline_shared_scale` option), two unused helpers and other unused styles and texts

## v1.3.71

- Battery chart restyled to a clean level view: a single green state-of-charge line with a soft fading area, no grid or reserve band, a badge with the current percentage at the end of the line and a marker with the time the battery was first full today
- The header keeps the current level, power and today's charged / discharged energy

## v1.3.70

- Battery chart redesigned: smooth state-of-charge line coloured by what the battery was doing (green charging, amber discharging, grey idle) with a soft fading area, the backup reserve shown as a dashed amber line with a light band below it, and a dot marking the current level
- The battery chart header now shows today's charged and discharged energy (from `daily_charge` / `daily_discharge`, or worked out from the battery history when they are not set)

## v1.3.69

- Tap or click a legend item at the top of the energy chart (solar, house, grid, forecast) to hide or show that line; the chart rescales to what is shown and the choice is remembered in the browser

## v1.3.68

- The house consumption in the energy chart (line, area, header and hover) now uses the same blue as the house in the card

## v1.3.67

- Daily energy values (solar, house, import/export, charge/discharge) show `--` when the sensor is unavailable, unknown or not set, instead of a misleading `0.0 kWh` (#32)

## v1.3.66

- Battery charge/discharge time no longer uses an old reading after the card was idle (hidden tab, off screen) for more than 15 minutes; the average starts again from the current power (#31)

## v1.3.65

- Solar is no longer used to fill gaps between sensors: power sent from solar to the house and to the battery can't exceed the measured solar production, so a late or missing reading no longer shows phantom solar flows or 100% self-sufficiency at night (#30)
- Self-sufficiency is now the share of the house load actually covered by solar and battery

## v1.3.64

- `reserve_entity` and `flow_length` set in YAML are no longer ignored: the battery reserve now follows the configured entity (tap the battery icon to open it) and comet flows use the configured length (#29)

## v1.3.63

- Charts are a little taller and keep a strip of headroom at the top, so the solar peak badge no longer touches the header or the top grid line; the header sits closer to the chart
- The house consumption gets a very light fading area under its line, like solar and grid, without hiding what is behind it

## v1.3.62

- Energy chart redrawn in a smoother style: curved lines (no more steps), soft fading areas under solar and grid import, the house line on top with a light shadow, no vertical grid lines, and the solar peak in a small labelled badge (e.g. "2.95 kW")
- Thinner lines on both charts
- The energy chart header now shows today's totals in kWh (solar, house, grid import) and the solar forecast for the whole day; touch or hover the chart to see the values at that time, forecast included
- The red grid line is only drawn where the grid is actually used, not along the bottom all day

## v1.3.61

- New option `detail`: `essential`, `normal` or `technical` to choose how much the card shows (essential = power, battery % and flows only; technical adds MPPT list, voltages, frequency, temperatures, price and the battery chart). Without it the card shows everything configured, as before; options you set yourself still win. Also in the visual editor

## v1.3.60

- The energy-source frame now splits the house load exactly like the inverter → house line: when the battery discharges more than the house needs (e.g. battery to grid), only the part that reaches the house counts as battery
- Flow pulses now also show power: fewer chevrons under 100 W, more as power rises, all of them above 1.5 kW (with a small margin so they don't flicker around a step). New option `flow_density`: `power` (default) or `full` for the old look; also in the visual editor
- Energy split moved into one shared function with automated tests (`npm test`), run on every push
- Removed unused legacy sparkline and tooltip code

## v1.3.59

- Charts scale their height with the card width (70 px on phones up to 140 px on wide screens) so they no longer look squashed on desktop

## v1.3.58

- The four 24h sparklines are replaced by two charts for today (00:00–24:00):
  - Energy chart: solar (with soft area), house and grid import on one chart, kW grid lines with a scale, a marker on today's solar peak and a dashed "now" line. If a solar forecast is configured in the Energy dashboard (Forecast.Solar, Solcast…), the forecast is drawn as a dashed line for the whole day
  - Battery chart: state of charge (0–100%), coloured by what the battery is doing — green charging, amber discharging, grey idle
- Each chart can be placed above or below the power flow, or turned off: new options `energy_chart` and `battery_chart` (`top` / `bottom` / `off`), and `solar_forecast` (on by default); all in the visual editor
- Touch or hover a chart to read the values at that time in its header; otherwise the header shows the live values
- Battery icon and its voltage / temperature moved up slightly so the power value sits at the same distance from the icon as on the house node

## v1.3.57

- Grid energy is now traced to where it goes: the inverter → house line only turns red for the part of the load the grid actually covers, and the inverter → battery line turns red when the battery is charging from the grid (split green/red when solar and grid charge it together)
- Self-sufficiency and the energy-source frame no longer count grid power used to charge the battery as house consumption

## v1.3.56

- New house icon: white walls, teal roof and door, cross-paned windows
- House windows follow day and night (sun entity): glass with a reflection by day, warm light at night

## v1.3.55

- Battery runtime uses the average battery power of the last 15 minutes, so the time no longer jumps with every load change
- Runtime longer than 48 hours is shown as "> 48h"
- While charging in daylight, if the battery would not be full before sunset the line shows the sunset time and the expected charge at sunset (e.g. "☀ 18:47 · ~78%")

## v1.3.54

- New grid icon: red hexagon with a lightning bolt
- New house icon: shaded house with lit windows
- Battery runtime line: a mini battery showing the target level (100% / reserve) in colour replaces the bolt / arrow
- Battery icon: fill closer to the outline, outline 1.2, reserve marker thinner (0.6) and kept inside the outline

## v1.3.53

- New battery icon: wide outlined body with a hatched amber backup-reserve zone and a marker at the reserve level
- New optional `reserve_entity` (e.g. the inverter's shutdown/backup SOC `number`): when set, it drives the reserve zone and the runtime estimate instead of `shutdown_soc`; tapping the battery icon opens it (slider in more-info)
- Battery fill is green by default, amber near the reserve (≤ reserve + 15%), red at or below it; bright green with a bolt while charging
- SOC number: bold, switching colour exactly at the fill edge (dark on the fill, white on the empty part)
- Battery runtime redesigned: clock icon + time left, then a bolt (charging) or arrow (discharging) with the target (100% / reserve) in colour and the clock time
- Battery voltage/temperature labels left-aligned next to the wider icon
- Inverter name moved to the upper-left of the inverter so the battery flow line no longer runs through it
- Thinner flow track behind the chevrons (half the previous width, still scales with `flow_size`)

## v1.3.52

- New flow style: animated chevrons (default). Each line shows arrows running in the direction of the energy, with speed proportional to power
- The inverter → house chevrons are coloured by source in real time (solar green, battery orange, grid red)
- New `flow_style` option (`chevron` / `comet`) and `flow_size` (0.5–2.5, default 0.7) to scale the chevrons and track; both in the visual editor
- `flow_length` now applies to the comet style only
- Browsers without CSS motion-path support fall back to the comet style

## v1.3.51

- All flow lines use the same comet length again: `flow_length` default is now 60% (10–80) for every line. The house line keeps its solar / battery / grid split

## v1.3.50

- House line comet is twice the `flow_length` (default 60% of the line, max 90%) so the solar / battery / grid split is easy to read; the other lines keep `flow_length`

## v1.3.49

- Flow lines are now a short comet that runs along the track from end to end, instead of a long bar sweeping in and out
- The house line comet is split by source in real time: solar (green) at the head, then battery (orange), then grid (red)
- New optional `flow_length` (10–80, default 30): comet length as % of the line
- Reduced motion: lines are shown solid (house line keeps the source colour split)
## v1.3.48

**Fixes**
- Grid status `unavailable` / `unknown` is no longer shown as a grid outage: the dot and the inverter bar turn neutral grey (#19). States are case-insensitive and `online`, `connected` and `on-grid` also count as online
- Re-applying the config (editor preview, config changes) no longer freezes the flow animations, drops the weather icon or blanks the 24h charts
- 24h charts: each value holds until it changes (time-weighted 30-min slots), so flat periods are drawn at their real value. Solar no longer floats above 0 W all night and a steady battery charge is no longer shown at a fraction of its power. Tooltips show the slot start time
- 24h charts honour kW sensors and `power_unit` (kW values were shown as W)
- `preset:` in YAML now fills unset entities, polarity and inverter name from that brand (it always fell back to Deye)
- Vertical swipes over the 24h charts scroll the page again on phones; a horizontal drag still shows the tooltip
- Battery SOC above 100% or below 0% no longer breaks the battery icon

**Performance**
- History refresh is incremental: after the first 24h load, each refresh only requests the last few minutes (~99% less data and recorder work)
- One history refresh per interval (the timer and state updates no longer both fetch)
- Animated values only touch the DOM when the displayed text changes (~40% fewer DOM writes per update)
## v1.3.47

- New `mppt_scale` option (0.8–1.6, default 1) to enlarge the PV1/PV2/PV3 side info (dual/triple MPPT); also available as the `--xpf-mppt-scale` CSS variable
- New animated weather icons (`weather_entity`): rain, pouring, thunder, thunder with rain, snow, sleet, hail, fog, wind, wind with clouds, exceptional; twinkling stars on clear nights. Animations respect reduced motion
## v1.3.46

* New optional `weather_entity` (any `weather.*`): the sun icon now shows the current conditions (partly cloudy, cloudy, rain, heavy rain, thunderstorm, snow/hail, fog, wind)
* At night (sun below the horizon) the sun turns into a moon, with the same weather overlays
* Self-sufficiency badge: larger leaf icon (7 px → 10 px)
* Weather temperature and humidity fall back to the weather entity attributes when `weather_temp` / `weather_humidity` are empty
## v1.3.45
 
- Self-sufficiency badge now uses the same size and height as the weather temperature, with the leaf just above it
- Hovering or tapping the self-sufficiency badge shows its name for a few seconds
- Self-sufficiency frame renamed to Energy source frame
- Energy source frame: grid and battery segments now grow symmetrically around their anchors
- Frame option renamed to `energy_frame` (old `autarky_frame` still works)
## v1.3.44
- Card style option: xPower (default) or Home Assistant (follows the theme's card background, shadow, border and radius)
- Self-sufficiency badge (leaf + percentage) is always visible
- Self-sufficiency frame can be turned off (autarky_frame: false); the badge stays visible
- Flow speed is now proportional to each line's power by default (flow_speed: proportional); synced keeps the previous phase-locked relay
- Language defaults to the Home Assistant language (language empty = auto)
- Editor labels update immediately when the language is changed
## v1.3.43
- Bug fixing
## v1.3.42

**Frame scales with the card**

- The frame stroke now scales with the card's width, like the rest of the SVG content: about 0.75px on a phone, 1px on a desktop, 2px on a TV, capped at 3px (never below 1px on standard-density screens). On large screens the fixed-width line was nearly invisible
- An explicit `--xpf-frame-width` (theme or card-mod) still takes precedence
- The density media query from v1.3.40/41 is removed; the width is now computed in `_ringPath()` and recomputed on every resize
## v1.3.41

**Frame polish and editor gap**

- `max-resolution` is only honoured from Safari 16, so the density query now also carries `-webkit-max-device-pixel-ratio`; older Safari no longer gets the 0.75px frame on a standard-density screen
- Badge and sunrise/sunset timers are cleared on disconnect, so a dashboard view change no longer leaves timeouts pointing at destroyed nodes
- Frame hit path carries a `<title>` with the self-sufficiency label and the ring SVG is no longer `aria-hidden`, so screen readers announce it
- Frame path is rebuilt on theme change, picking up a different `--xpf-radius`
- `sparkline_shared_scale` is now in the visual editor (Sparkline scale: Independent / Shared)

**Frame refinements**

- Frame is thinner and softer by default: 0.75px on high-density screens (1px on standard ones), segments at 70% opacity, so it no longer outweighs the data at night
- Themeable via `--xpf-frame-width` and `--xpf-frame-opacity`; the path inset follows the actual stroke width, so corners stay concentric at any value
- Segment placement now favours the smaller segments (weight 1/f²): a minority source stays centred on its own side, e.g. a 20% grid share sits on the left instead of being pushed to the top by a dominant battery, while the dominant segment flexes
*/
## v1.3.40

**Third MPPT and compact MPPT list (#14)**

- New optional entities `solar3` and `pv_voltage3`; the solar total, flows, frame and self-sufficiency sum every configured MPPT
- With two or three MPPTs the per-input readings move to a compact list left of the sun (label · power · voltage, power right-aligned), vertically centred on the daily total; the daily total sits to the right. Replaces the PV1/PV2 side columns and their arrows
- Each list row opens its own entity's more-info
- Spacing: list spans x 112–192, clearing the weather/price pills (end at x 84) and the sun ring (x ≈ 210); daily total centred at x 338 clears the ring on the right (x ≈ 290); voltage line moved to y 48 so it no longer touches the 13px daily text
- Fix: the SOLAR (24h) sparkline only read MPPT1; it now sums the history of every configured MPPT
## v1.3.39

**Self-sufficiency moves to the card frame**

- The donut badge is gone; the card's own frame is now the indicator, a rounded-rect path traced over the border, split green solar / orange battery / red grid in the same proportions, starting at the top centre and running clockwise
- Path is rebuilt from the card's live width, height and radius via `ResizeObserver`, so it follows any dashboard column width and any `--xpf-radius` override
- Hovering or tapping the frame reveals the leaf and the percentage where the donut used to sit; it fades out 0.6s after the pointer leaves, or 3s after a tap
- `ha-card` border set to transparent; the dynamic border colour it used to carry is now redundant

**Fix: `sparkline_shared_scale` had no effect (#13)**

- Added `sparkline_shared_scale` to `DEFAULTS`; `setConfig` only copies keys present there, so the option was silently dropped and the shared scale never applied
- Sparkline tooltip dot now uses the same scale as the drawn curve, so it stays on the line when the shared scale is enabled
## v1.3.38

**Sparklines, optional shared scale**

- New optional config `sparkline_shared_scale` (default `false`): when `true`, the four 24h sparklines normalise to one common peak across solar/load/grid/battery, so their heights are comparable and a near-zero grid renders as a low flat line instead of a full-height wave
- Default behaviour unchanged, each sparkline still auto-scales to its own peak, which keeps each shape legible for reading patterns
## v1.3.37

**Self-sufficiency donut, redesign**

- Ring enlarged (`r` 13.5 -> 22) and thinned (`stroke-width` 7 -> 5) for clear legibility on phones; badge recentred to `498,30` and kept fully inside the viewBox
- Single static leaf glyph pinned in the centre above the percentage, replacing the three leaf/battery/plug icons that orbited each segment
- Percentage font scaled up to match the larger ring (10.8, 8.5 for `100%`)
- Segment split (green solar/orange battery/red grid) and the 0.6s smooth transitions retained
- `_auMove` helper and the `.au-ic` CSS rule are now unused
## v1.3.36

**Self-sufficiency donut (polish)**

- Icons no longer overflow the ring, reduced to `scale(0.23)` with stroke width 3, so they sit fully inside the band
- Percentage text shrunk to 6.6 (5.2 for `100%`) so wider digits like 7/8 no longer touch the inner edge of the ring
- Leaf/battery/plug icons now animated via SVG `transform` attribute with a rAF tween (600ms ease-out), fixing WebKit/iOS misplacing the icon due to `transform-origin` quirks on SVG
## v1.3.35

- Bug fixing
## v1.3.34

**Self-sufficiency donut**

- The mini autarky ring is now a donut split by source feeding the home: green = solar, amber = battery, red = grid
- Each slice carries its own icon (leaf / battery / plug), oriented radially with the base towards the centre; icons hide when a slice is below 15%
- Slices and icons animate smoothly when proportions change (respects reduced motion)
## v1.3.33

**Performance**

- `ha-card` now uses `contain: layout paint style` and the main SVG is promoted to its own compositor layer (`will-change: transform`) flow and LED animations no longer repaint the whole card (incl. the 40px box-shadow) every frame
- Flow resync no longer forces a synchronous reflow (`offsetWidth` hack removed); animations are restarted via the Web Animations API
- Value tweens (solar/battery/grid/load/EV/extras) now share a single `requestAnimationFrame` loop instead of one loop per value
- `hass` setter diffing uses a precomputed, deduplicated entity list built in `setConfig`
- Solar day ring skips recomputation unless `sun.sun` attributes or the current minute change
- Node hover uses `opacity` instead of `filter: brightness()` (avoids a filter layer on hover)

No visual changes.
## v1.3.32

**Performance**
   - **animations pause off-screen.** Flow, LED and battery
     animations now pause (and state updates are skipped) while the card
     is scrolled out of view or on an inactive tab. Noticeable CPU/battery
     saving on mobile and on dashboards with several cards.
   - **no redundant DOM writes.** Attributes, text and styles
     are only written when the value actually changes (~90 SVG writes per
     update reduced to only the ones that changed).
   - **cached text measurements.** Trend-arrow positioning no
     longer forces a layout on every update.
   - **theme only re-evaluated when `hass.themes` changes**
     (previously on every state update); system colour-scheme changes are
     still picked up.
   - Sun ring ticks only redrawn when the lit count changes.
   - Removed unused defs/CSS (glow filter, sunSpin, srPulse).
## v1.3.31
   - Home node icon restored to the default theme colour.
## v1.3.30
   - Trend indicators now default to arrows (arrow_style: arrow).
     Set arrow_style: chevron to restore the previous chevrons.
   - CASA (home) label centred above the house icon, matching the
     other node labels.
   - New option temp_unit: auto | C | F. Temperatures now follow the
     sensor's own unit (auto) or can be forced/converted to °C or °F.
## v1.3.29
   - Battery 24h graph now uses net charge/discharge when split
     battery_charge / battery_discharge entities are configured,
     instead of only the single battery power sensor (fixes a flat
     or empty battery sparkline on Growatt and similar split setups).
   - **Trend arrows redesigned:** crisp SVG chevrons beside each value,
     coloured per node, animate on value change (honours reduced
     motion). New option arrow_style: chevron (default) | arrow.

## v1.3.28

- **Auto power-unit detection.** Power sensors reporting kW/MW are now
  converted to W automatically (`power_unit: auto|W|kW`, default `auto`).
  Fixes dull/inactive-looking nodes and frozen flow animations on
  inverters that report power in kilowatts (e.g. Sigenergy).
- **Performance: cached element lookups.** Shadow-DOM element references
  are now cached instead of re-queried on every update (~100
  `getElementById` calls removed per tick). Most noticeable on always-on
  panels and dashboards running several cards at once.

## v1.3.27

- **Autarky ring, smoother transitions.** The coloured slices now glide
  when the mix changes instead of jumping, and the centre percentage counts
  up/down with the same easing as the power values. Both honour reduced
  motion.
- **Home flow bands — fixed order.** The inverter → home line now shows the
  source bands in a fixed order (solar, battery, grid) instead of ordering
  them by size.

## v1.3.26

- **Extra consumption nodes.** Appliances, garage, heat pump, and a spare
  "extra" node, each with its own power entity, icon, label, and flow to
  the home.
- **Energy price display** with per-source price icons.
- **Click-through more-info.** Tapping a node opens its Home Assistant
  more-info dialog.
- **Swedish (sv) translation** added.

_Thanks to @Cm0n89 for this contribution._

## v1.3.25

- **Self-sufficiency ring split by source.** The autarky mini-ring is now
  divided into coloured bands by what's feeding the home — green = solar,
  amber = battery, red = grid. The ring always fills to 100%; the centre
  number still shows self-sufficiency (solar + battery share).
- **Inverter → home flow line split by source.** The same colour bands are
  applied to the home flow line, ordered from the smallest share (at the
  inverter) to the largest (at the home end). Same line and pulse animation
  as before.

## v1.3.24
- Bug fixing

## v1.3.23
   - **Fix:** grid-export flow phase, resync compared 'fl' but the class is 'fL',
     so the -T/2 outlet delay never applied while exporting. Corrected to 'fL'.
   - **Solar node (single MPPT):** daily kWh and PV voltage enlarged to match the
     grid node (13px / 11px) and nudged right (x 314 -> 330) to clear the sun.

## v1.3.22

- **Solar day ring redesigned**, 96 thin radial ticks (r 32→40, amber→coral gradient) replace the continuous arc. Elapsed ticks light up as the day progresses; the rest stay dimmed. Progress path, position dot and halo removed.
- **Sun icon**, rays removed in favour of a radial-gradient disc (r=19) with a soft halo (r=28). The `sun-spin` rotation was dropped (invisible on a plain disc), along with its keyframes and the unused `.sr-halo`/`srPulse` rules.
- **Sunrise/sunset times**, hidden by default, revealed on hover or on tap of the ring (invisible hit path + `.srshow` class for 3s on touch). Tapping the ring no longer opens the solar more-info dialog.
- **Inverter icon redesigned**, near-square white body (38×38, rx 5), dark central capsule with three status LEDs (green solar, amber battery, red grid) and three connector tabs on the base. The skeuomorphic box, LCD readout, bolt, vents and the 4th (load) LED are gone.
- **Accent bar tied to grid status**, green when the grid is online, red when it is down, Huawei red when no `grid_status` entity is configured.
- **Flow lines re-anchored** to the new inverter body: equal 6px gap on all four sides (solar/battery moved in, grid/home moved out). The EV line is unchanged.

## v1.3.21

### Fixed
- 24h sparklines floated above the panel bottom when header text wrapped (narrow layouts equalize panel heights). Charts are now pinned to the bottom of each panel.

### Added
- **Solar day ring**: 270° arc around the sun icon showing sunrise → sunset progress, amber gradient, animated position dot (opacity pulse only), sunrise and sunset times at the arc ends. Uses `sun.sun` (configurable via `sun_entity`), hidden below the horizon. New editor field, translated in 8 languages.

### Changed
- PV1/PV2 side info restructured as centered columns (title / power / voltage) with amber inward arrows outside the values. Single-MPPT setups keep the daily kWh on the right.
- `SOLAR` label moved up (y −2 → −10); viewBox top extended (0 → −8) for dot clearance at solar noon.

## v1.3.20

- Bug fixing

## v1.3.19

**Visual**
- Main SVG viewBox height 487 -> 470: kills the dead band under the battery node (content ends ~463). Scales with width, so the phone gap shrinks proportionally. Compact mode unaffected, nothing sits below y=470. Also v1.4.7 gap fix used mm by mistake (4mm ~ 15px); now 4px.

## v1.3.18

**Animation**
- True pass-through relay: Home outlet delayed -T/2 so its pulse departs the inverter the instant the inlet pulse front arrives (was: departed only after inlet fully drained). Home -> EV keeps zero delay, which now chains exactly off the pulse arriving at Home.

**Fixes**
- Dual-color SOC numbers invisible on iOS (WebKit ignores clip-path on SVG <text>, layers cancel out). Replaced text clip-paths with nested <svg> viewport cropping battery + EV pill. Desktop unchanged.

## v1.3.17

**Visual**
- Power values vertically aligned to a consistent ~15px from each icon's visual edge (solar y=82->81, grid y=268->265) real geometry varies but perceived gap is now even
- Removed green pulse on the battery fill while charging (dimming made the number hard to read); solid green fill + bolt remain


**Features**
- New option `grid_threshold` (W, default 0): grid readings below it count as 0 value dims, flow stops, icon goes inactive, autarky unaffected by standby draw


**Fixes**
- Battery no longer shows green charging state at 100% SOC (residual standby draw kept it green)
- Battery node alignment: icon group now centers on the pill body (values below no longer look shifted right)  
- Battery power/daily/runtime rows moved up 8px gap to icon now matches the Home node
- Flows/LEDs frozen when the OS has "reduce motion" enabled v1.3.16 honored it unconditionally. Now gated by new config `animations`: 'auto' (default, follow OS) or 'always' (ignore OS). Applied via :host(.rm) class instead of a hard @media rule; tween respects the same setting.

## v1.3.16

**Features**
- Editor: one-click **entity auto-detection** reads the HA Energy Dashboard preferences (daily energy stats) and applies power-sensor heuristics; only fills empty fields
- Editor: **live entity validation** unknown entity ids get a red border and a warning
- Editor: field labels **translated in all 8 languages**
- EV SOC displayed as a **mini iOS pill** (matches the battery icon, green while charging)

**Visual**
- Smooth **count-up tween** on all main power values (600 ms, cubic ease-out)
- Sparkline areas now use **vertical gradient fills**

**Accessibility**
- `prefers-reduced-motion` honored: all animations off, values update instantly
- `prefers-color-scheme` fallback for theme auto-detection when HA theme info is absent


## v1.3.13, v1.3.14, v1.3.15

- **Bug fixing**

## v1.3.12

### Features
- **EV charging node** new node in the bottom-right corner, below Home: car icon, charge power, optional SOC and daily charged energy
- New optional entities: `ev_power`, `ev_soc`, `daily_ev` (visual editor + YAML) node is hidden when not configured
- Animated Home → EV flow (green) with blinking charge bolt while charging; click opens more-info

### Example
```yaml
ev_power: sensor.wallbox_power    # W
ev_soc: sensor.car_battery        # % (optional)
daily_ev: sensor.wallbox_today    # kWh (optional)
```
### Visual
- **Battery icon redesigned iPhone-style** SOC percentage now rendered inside the icon, over the fill level (white text with dark outline for legibility)
- Battery icon enlarged (scale 1.70 → 2.05); standalone SOC text row removed; daily/runtime rows moved up.

## v1.3.11

### Performance
- `hass` setter now diffs configured entity states, full DOM update is skipped when nothing relevant changed (previously ran on every state change of *any* HA entity)
- Updates and history polling pause while the tab is hidden (`visibilitychange`); instant refresh on return

### Fixed
- **Sparklines**: 24h history is now bucketed by timestamp into 48 uniform 30-min slots with forward-fill, fixes time-axis distortion and wrong tooltip times caused by `significant_changes_only` irregular sampling
- **Editor**: identical config echo from HA no longer re-renders the form, so input focus is preserved while editing
- **Autarky badge**: ≥90% glow now works via SVG filter (previous CSS `box-shadow` was dead code on SVG elements)
- Consistent null guards on battery level bar and flow line updates; `parseInt` with explicit radix in editor

### Added
- **Battery runtime**: while charging, shows estimated time to 100% with ETA (mirrors the existing discharge estimate)
- `getGridOptions()` for proper default sizing in HA sections view

### Internal
- Removed duplicated/corrupted v1.3.6 changelog block and dead CSS

## v1.3.10

### Fixed
- **Card crash with dual MPPT** - removed a dead code branch that referenced a variable before its declaration, throwing a `ReferenceError` and blanking the whole card when a second solar string was configured without PV voltage sensors.
- **Autarky badge language** - the badge label is now translated instead of being hard-coded in Portuguese.
- **Release pipeline** - the GitHub Action no longer fails on `npm ci` (no lockfile); the build now outputs to `dist/` instead of overwriting the source file, and the release uploads the minified `dist/` artifact.

### Changed
- Inverter name is now HTML-escaped before being rendered into the SVG.
- `hass-more-info` now dispatched as a proper `CustomEvent`.

## v1.3.9

- Bug fixing

## v1.3.8

### Fixed
- **Solar node text overlap** - PV1/PV2 power and PV voltage text no longer overlap the sun icon. Root cause: the `.vd` CSS class (`text-anchor:middle`) was overriding the SVG `text-anchor="start"` presentation attribute; now set via inline style.

### Added
- **Split battery sensors (Solis/Modbus)** - new optional `battery_charge` and `battery_discharge` entity fields for integrations that expose separate positive-only sensors. The card computes `discharge − charge` internally and ignores the polarity flag when these are set.
- **Three-phase grid voltage** - new optional `grid_voltage_l2` and `grid_voltage_l3` fields. When set, the grid node shows all three phases: `240/241/239V · 50.0Hz`.

## v1.3.7

**Fixes**

- Solis polarity - corrected for Modbus integrations. The preset now uses negative convention (same as Deye/Sunsynk), which means charging will show the correct direction without any manual override.
- Inverter LCD value - it was incorrectly showing the sum of all power flows, which made no sense. It now shows home consumption, matching the HOME node value.

**New**

- Victron dual MPPT - the Victron preset now includes solar2 and pv_voltage2 fields. When both MPPT sensors are configured, the Solar node displays a per-string breakdown: PV1: 180W  PV2: 151W, with the daily total on the line below.

**Visual**

- Font sizes increased - the smaller sub-labels (voltage, frequency, daily kWh) bumped from 9.5px/12px to 11px/13px.

## v1.3.6

**Visual**
- Autarky badge moved to top-right corner, aligned with weather widget top edge and right margin
- Badge color reworked — deep teal green background `#0d2b22` / border+bar `#1a4a36`; status threshold colors (≥50/25%) toned down with low-alpha rgba

**Animation**
- Inlet flows (solar/grid/battery → inverter) run at 75% of base speed — faster
- Outlet flow (inverter → home) runs at base speed — slower
- Visual effect of energy accumulating at the inverter before flowing out to home

**CSS Custom Properties**
- `--xpf-flow-width` — flow line stroke width (default: `3`)
- `--xpf-dash-size` — dash segment size (default: `100`; low value e.g. `8` = dot effect)

### v1.3.5
**Visual**

- Autarky badge moved to top-right corner
- Badge size reduced 15% (55×40 → 47×34)
- Badge green softened — border/fill use low-alpha rgba instead of solid #66BB6A; status threshold colors (≥80/50/25%) also toned down
- Added 8mm spacing between battery data and sparklines row

**Animation**

- Inlet flows (solar/grid/battery → inverter) run at 75% of base speed — faster
- Outlet flow (inverter → home) runs at base speed — slower
- Visual effect of energy accumulating at the inverter before flowing out to home

**CSS Custom Properties**

- --xpf-flow-width — flow line stroke width (default: 3)
- --xpf-dash-size — dash segment size (default: 100; low value e.g. 8 = dot effect)

### v1.3.4
- **Autarky badge** - vertically aligned with battery runtime text

### v1.3.3
- **Layout** - removed empty space between main card and sparkline charts

### v1.3.2
- **Autarky badge** - removed glow effect at 100% autarky
- **Layout** - reduced spacing between card and sparkline charts

### v1.3.1
- **2nd Bug fixing**

### v1.3.0
- **Bug fixing**

### v1.2.9
- **Autarky badge** - more compact dimensions (44×56), smaller font to keep number inside bounds, right-aligned to match weather widget margin

## v1.2.8
- **Bug fixing**

## v1.2.7

- **Bug fixing**

### v1.2.6

**Fixed**
- **Grid Voltage** now displays independently of Grid Frequency — each field renders on its own when only one is configured
- **Victron polarity** preset corrected to `positive` (Venus OS / SmartShunt reports discharge as positive, charge as negative); update your card if you were using the Huawei preset as a workaround
- **Solis** battery polarity no longer reverses regardless of selection — dedicated Solis preset added with correct polarity (`positive`)

**Added**
- **Dual MPPT support** — new `Solar Power (MPPT2)` and `PV Voltage (MPPT2)` entity fields; when both are set, total solar power is the sum of both strings and voltages display as e.g. `48V / 52V`
- **Solis preset** — dedicated preset for Solis (SolisCloud) inverters with correct default entities and polarity
- **Autarky badge** — replaced the flat pill with a bold badge showing the percentage in large type and a colour-coded band; positioned bottom-right of the card

### v1.2.5

**New Features**

- Entity click to open more-info dialog on all power nodes (solar, grid, load, battery)
- Battery sparkline with 24-hour history, tooltip, and charge/discharge daily summary
- Touch support for sparkline tooltips on mobile and tablet devices
- Energy cost overlay with configurable import cost and export earnings sensors
- Compact mode to hide sparklines for sidebar and popup use
- 15 CSS custom properties (--xpf-*) for theme and style customization

**Performance**

- requestAnimationFrame throttle on hass updates to reduce unnecessary redraws
- History loading and timer disabled in compact mode to eliminate redundant API calls

**Build**

- Added esbuild build pipeline with minification
- Added GitHub Actions workflow for automated releases on tag push
- Updated hacs.json with minimum Home Assistant version requirement
- Added package.json with build and watch scripts

**CSS Custom Properties**

- --xpf-bg, --xpf-radius, --xpf-shadow, --xpf-padding
- --xpf-solar, --xpf-battery, --xpf-grid, --xpf-load
- --xpf-green, --xpf-red, --xpf-orange
- --xpf-text, --xpf-text-secondary, --xpf-font-size
- --xpf-sparkline-bg, --xpf-sparkline-radius

**Configuration**

- New options: compact, import_cost, export_cost
- Layout selector in visual editor (Full / Compact)
- Import Cost and Export Earnings entity fields in visual editor

### v1.2.4

**Bug fixes**
- Grid status dot restored — green (online) / red (offline) indicator next to the grid label, reads from `grid_status` entity.
- Fixed copyright header to match MIT license.
- Tooltip time calculation corrected (was rounding to minutes, now uses fractional hours for accurate timestamps).
- History loading guard: `_loadHistory` now checks `this._h` exists before proceeding.

**Visual improvements**
- Smooth icon fade transitions (0.8 s) when power goes on/off — icons and values no longer snap instantly to dim/bright.
- Flow snake lines fade in/out smoothly instead of appearing/disappearing instantly.
- All flow animations synchronized — single shared speed based on the highest active power, all lines pulse in phase.
- Removed animation delay staggering for cleaner coordinated flow.

**Performance**
- Sparkline max values cached on history load — tooltips no longer recalculate `Math.max(...data)` on every mousemove.
- `downsample` extracted to class method — no longer recreated as a closure on every history refresh.

### v1.2.3

- Inverter LCD font size reduced to 6.5 px with tighter letter-spacing to fit within display bounds.

### v1.2.2

- Card border color now reflects the dominant energy source: green (solar), amber (battery), red (grid). Transitions over 1.5 s.
- LCD display redesigned: white text, unified green fill, no lightning icon or blink animation.
- Aurora effect removed; autarky pill golden glow at 90%+ retained.

### v1.2.1

- Ambient glow on card border based on dominant energy source.
- Inverter LCD display added showing total power throughput.
- Aurora gradient background above 90% autarky.
- Flow line color and opacity cross-fade over 800 ms.

### v1.2.0

- Bug fixes.

### v1.1.9

- Sun icon rotates while solar power exceeds 10 W; dims to 25% opacity when inactive.
- Solar, grid, home, and battery icons dim to 25% opacity when power is below 10 W.
- Battery fill turns green with pulse animation while charging above 10 W.

### v1.1.8

- Inverter bolt breathing glow animation.
- Battery charging animation.
- Sun rotation speed set to 20 s.
- Inverter-to-home flow uses yellow when battery is dominant source.
- Sparkline height increased to 55 px.

### v1.1.7

- Weather widget border and divider repositioned.
- Battery discharge flow color changed to yellow.

### v1.1.6

- Flow animations sequenced: incoming completes before outgoing starts.
- Weather widget border widened.

### v1.1.5

- Solar-to-inverter flow changed to green.
- Inverter-to-home flow color dynamic based on dominant source.
- Flow speed increases at 1000 W, 2000 W, 3000 W thresholds.

### v1.1.4

- Minor bug fixes.

### v1.1.3

- Grid tower icon changed to dark red.
- Light theme support with automatic detection.
- Adaptive history sampling for datasets exceeding 10,000 points.

### v1.1.2

- Flow animation stutter fix: speed updates only on changes exceeding 10%.

### v1.1.1

- Minor update.

### v1.1.0

- Zero-value sensors display correctly.
- XSS protection in editor via input sanitization.
- History request deduplication.
- Flow animation refined.
- Weather display added.
- 8 languages added.
- MIT license.

### v1.0.9

- Flow animation changed from dots to pulse/snake style.
- Inverter icon redesigned with 4 dynamic LEDs.
- Color-coded power values introduced.

### v1.0.1... v1.0.8

- Bug fixing.

### v1.0.0

- Initial public release.
