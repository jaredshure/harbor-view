# Harbor View

> A quiet piece of nautical art for a waterfront window.

Harbor View shows, calmly and continuously, what is passing through one fixed
vantage point — the ocean, the channel, and the sky above Fort Lauderdale.

It is built for people who like to glance, not monitor.

---

## Harbor View 2.0 (Web)

The current active development. A TypeScript + Vite single-page application
with two full-screen views:

**Living Harbor** — A photorealistic coastal scene (the actual residence view)
with cruise ships moving across the ocean at their real positions, headings,
and speeds. Smooth animation. An understated info bar for ship name/route/speed.
Attractive even when no ships are visible.

**Harbor & Air** — An overhead geographic map showing marine vessels and
aircraft over the Fort Lauderdale area. Restrained NOAA-style glyphs. Calm,
legible, ambient.

### Running locally

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173. Controls:
- **Tab** — switch between Living Harbor and Harbor & Air
- **← →** — cycle through simulated scenarios
- **F** or double-click — toggle full-screen
- **Escape** — show/hide the scenario picker

### Building for deployment

```bash
cd web
npm run build        # outputs to web/dist/
npm run preview      # preview the production build
```

Deployment target: Cloudflare Pages. See `web/wrangler.toml` for
configuration. Do not add account credentials to that file — set
`CLOUDFLARE_ACCOUNT_ID` as an environment variable.

### Simulated scenarios (M1)

M1 uses deterministic simulated data only (no live data). Six scenarios:
`empty`, `single-arrival`, `multi-cruise`, `air-traffic`, `stale`, `all`.
Scenarios are defined in `web/src/simulation/scenarios.ts`.

---

## Harbor View 1.x (Python / Raspberry Pi)

The original implementation. A Python appliance that renders a NOAA-chart-style
map to PNG and drives a Raspberry Pi HDMI or Waveshare e-ink display.

Tagged at **v1.0.0** — preserved and actively maintained alongside 2.0.

### Running the Python renderer

```bash
pip install -r requirements.txt --break-system-packages  # or in a venv
PYTHONPATH=src python3 src/harbor_view/chart/render.py
```

This writes `output/harbor_view.png` using the placeholder fleet (the
default). There's no CLI yet — the renderer's tunable constants live
at the top of `src/harbor_view/chart/render.py`, `geometry.py`, and
`providers/placeholder.py`.

To use a different vessel source, pass a `VesselProvider` to `render()`
directly (see `docs/sprint-003-notes.md`).

For live data, copy `.env.example` to `.env` and fill in your AIS provider
key. See `docs/sprint-004-notes.md` for configuration details. (Note:
AISStream.io is shutting down; provider migration is a future milestone.)

### Running as an appliance (Raspberry Pi)

See `docs/installation.md` for setup and `docs/deployment.md` for how the
appliance layer is assembled.

---

## What it is *not*

- Not a general-purpose AIS or flight tracker.
- No search, no fleet management, no history, no alerts.
- Not trying to cover the world's oceans. One view, from one place.

## Project layout

```
harbor-view/
├── README.md           This file
├── CLAUDE.md           Guidance for AI coding assistants
├── PRODUCT_SPEC.md     Product vision, scope, and design intent
├── TASKS.md            Ordered implementation plan (1.x and 2.0)
├── requirements.txt    Python runtime dependencies
├── .env.example        Documents required/optional environment variables
├── docs/               Design and technical documentation
├── deploy/             Raspberry Pi appliance deployment artifacts
├── assets/             Static assets (fonts, icons, reference imagery)
├── src/
│   └── harbor_view/   Python package (1.x implementation)
│       ├── chart/     Rendering: geometry, glyphs, renderer
│       ├── providers/ Vessel data model + provider architecture
│       └── appliance/ Operational lifecycle (refresh loop, provider selection)
├── tests/             Python test suite (165 tests, mirrors src/)
├── web/               TypeScript/Vite web application (2.0)
│   ├── src/           Application source
│   │   ├── types.ts   Normalized data contract
│   │   ├── config.ts  All configurable parameters
│   │   ├── geometry.ts Port of Python coordinate math
│   │   ├── simulation/ Deterministic simulated scenarios
│   │   ├── views/     Living Harbor and Harbor & Air renderers
│   │   ├── rendering/ Coastline and glyph drawing
│   │   └── animation/ Dead-reckoning interpolator
│   └── wrangler.toml  Cloudflare Pages configuration
└── output/            Generated/rendered output (gitignored)
```

## License

TBD — a license will be chosen before the first public release.
