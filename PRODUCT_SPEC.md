# Harbor View — Product Specification

## 1. Harbor View 2.0 Vision

Harbor View 2.0 is a **web-based ambient art display** anchored to a single
oceanfront vantage point overlooking the Atlantic Ocean and the flight paths
into Fort Lauderdale–Hollywood International Airport.

The experience has two views, both calm and ambient:

### Living Harbor
A full-screen photorealistic coastal scene — the actual view from the residence
— with cruise ships moving across the ocean at their real positions, headings,
and speeds. Ships animate continuously and smoothly. An understated information
strip at the bottom shows name, route, and speed when ships are present. When
no cruise ships are visible, the ocean scene stands on its own. No aircraft in
this view.

### Harbor & Air
An overhead geographic map showing marine and aviation traffic over the
Fort Lauderdale area. Vessels are shown as restrained NOAA-style glyphs;
aircraft appear as simple symbols with callsign and altitude. The same calm,
minimal design philosophy applies: information is legible but never dense.

### Technical direction (2.0)
- Web-first. Optimized for 1920 × 1080 landscape; scales gracefully to smaller
  viewports. Full-screen kiosk capable.
- Smooth browser-based animation (~60 fps via `requestAnimationFrame`).
  Position data updates every 15–30 s (marine) and 5–15 s (aviation);
  dead-reckoning interpolation bridges the gaps.
- Cloudflare Pages + Workers + D1 hosting (free tier).
- Data collection runs separately — on a Raspberry Pi, a small VPS, or any
  always-on process — and publishes normalized snapshots to Cloudflare.
- Marine and aviation data providers are interchangeable. Specific providers
  are selected per milestone; the frontend is provider-agnostic.
- Configurable to any single coastal vantage point via environment variables.

---

## 2. Harbor View 1.x Vision (preserved)

Harbor View 1.x is a piece of nautical art. It shows, quietly and
continuously, the commercial vessels currently visible from one fixed
waterfront vantage point — a window, a deck, a balcony.

The experience it's after is closer to a tide clock or a barometer than
a piece of software: something you glance at, not something you operate.

### Problem statement (1.x)

People who live or work on the water often develop a quiet, ongoing
curiosity about what's passing by — the tanker easing toward port, the
tug working a barge upriver, the container ship on the horizon at dusk.
Existing tools for this (MarineTraffic, VesselFinder, and similar) are
built for professional or hobbyist tracking: dense maps, filters,
search, fleet history. They are useful, but they are not *calm*, and
they are not scoped to a single, personal vantage point.

Harbor View exists to answer one narrow question, beautifully: *what
ships can I see from here, right now?*

### Target experience (1.x)

- A single fixed location (the residence) with a defined field of view.
- A display — physical screen, frame, or browser tab — showing the
  vessels currently within that field of view.
- Visual presentation that favors restraint: typography, whitespace,
  and a limited, considered color palette over data density.
- Updates happen, but the interface should never feel like it's
  demanding attention.

---

## 3. Shared scope

### 3.1 In scope (both versions)

- Determining which commercial vessels and aircraft are within a configured
  geographic field of view from a fixed observer location.
- Retrieving position data from suitable data sources (exact providers chosen
  per milestone).
- Rendering a calm, art-like visual representation (minimalist iconography,
  labels, distance/heading framed gently rather than as raw telemetry).
- Configuration of the observer's location, field of view, and display
  preferences.
- Producing output suitable for display on screen or export as static images.

### 3.2 Out of scope (explicitly)

- General-purpose vessel or aircraft search or lookup by name/MMSI/ICAO.
- Historical playback, route history, position logs, or voyage archives.
- Global or multi-region tracking — Harbor View cares about one place.
- Alerts, notifications, or anything designed to interrupt the viewer.
- Multi-user accounts, sharing, or social features.
- Aircraft route planning or flight tracking beyond the local view.
- Multi-session or public deployment (single-user personal display).
- Becoming a competitor to professional AIS or flight tracking platforms.

---

## 4. Users

A single primary user: the person living at (or visiting) the waterfront
residence the system is configured for. Harbor View is not designed for
multi-tenant or public deployment, though the configuration should be clear
enough that someone else could adapt it to their own vantage point.

---

## 5. Design principles

1. **Calm over comprehensive.** When a feature could go either way,
   prefer the version that's quieter.
2. **One view, not the world.** Scope stays anchored to the configured
   vantage point.
3. **Art first, data second.** The display should be pleasant to look
   at even on a slow day with one distant ship on the horizon.
4. **Small and legible.** The codebase should stay small enough that
   one person can hold the whole thing in their head.
5. **Honest animation.** Dead-reckoning is a display technique for smooth
   motion, not a truth claim. Authoritative data values are always from
   the last server report. Stale positions are visually distinguished.

---

## 6. Success criteria

Harbor View succeeds if someone can glance at it — without reading a
manual, without clicking anything — and immediately understand what's
out on the water in front of them, and find it pleasant to look at.
