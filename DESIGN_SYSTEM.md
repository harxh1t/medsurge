# MedSurge Design System — Light

**The idea: a printed clinical report that happens to be live.** Warm paper (`#FBFBF9`), near-black ink (`#15171A`), hairline rules (`#DFDFDA`), monospaced figures (`Geist Mono`), and colour appearing only to signal stock risk (`--critical`, `--warning`, `--healthy`).

- Self-hosted `Geist` (weights 400, 600) and `Geist Mono` (weight 500, `tabular-nums`) in `app/fonts/`.
- Tokens defined in `app/globals.css`. No hardcoded hex values or `rgb()` in components.
- 3px square left risk spine on risk rows, KPI tiles, and cards (healthy uses `--rule`, never green).
- Prose capped at `max-width: 68ch`.
- 240px fixed left sidebar on application screens; 12-column hero with live product panel on `/`.
