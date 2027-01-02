/** All configurable parameters for Harbor View 2.0. */

export const GEO = {
  /** The Palms, 2100 N Ocean Blvd, Fort Lauderdale — the observer's vantage. */
  refLat: 26.155531,
  refLon: -80.100832,
  /** Compass direction pointing toward open water from the vantage point. */
  seawardBearingDeg: 90.0,
} as const;

export const CHART = {
  /** How far seaward the Harbor & Air map extends, in nautical miles. */
  seawardRangeNm: 8.0,
  /** Fraction of total x-span on the land side of the reference point. */
  coastFracFromLeft: 0.21,
} as const;

/**
 * Living Harbor view calibration.
 *
 * Living Harbor is animated photographic artwork driven by real marine traffic.
 * Ships are positioned approximately based on their longitude (east-west progress
 * through the viewing zone) rather than optically precise projection.
 *
 * Replace these constants with values derived from the actual photograph.
 * All geometric relationships come from these values alone — no code changes
 * needed when substituting the real image.
 */
export const LIVING_HARBOR = {
  /**
   * URL of the approved background painting.
   * null → canvas-drawn placeholder sky/ocean.
   */
  BACKGROUND_IMAGE_URL: '/living-harbor-background.png' as string | null,

  /**
   * Horizon line position as a fraction of canvas height from the top.
   * Derived from the approved background painting (1670 × 941).
   */
  horizonFrac: 0.41,

  /**
   * Ship waterline position as a fraction of canvas height.
   * The bottom of the hull sprite is placed here. Ships at this depth
   * appear in the open ocean area above the surf/beach foreground.
   * Calibrated against the approved reference mockup: hull bottom ≈ 52%.
   */
  waterlineFrac: 0.52,

  /**
   * Visible sprite width as a fraction of canvas width.
   * Measured from the actual non-transparent pixel bounds of the sprite,
   * not the full padded PNG dimensions.
   */
  shipWidthFrac: 0.30,

  /**
   * Horizontal corridor: the longitude viewing zone maps linearly to
   * this x range within the canvas (as canvas-width fractions).
   * Keeping the right end before the hotel/beach area (≈ 0.62) ensures
   * ships are always composited over open ocean.
   */
  corridorXStart: 0.04,
  corridorXEnd:   0.62,

  /**
   * A cruise ship must be within this geographic zone to qualify for display.
   * Only the first qualifying ship is shown; it is retained until it leaves.
   */
  VIEWING_ZONE: {
    minLat: 25.90,
    maxLat: 26.40,
    minLon: -80.12,  // just east of shore reference
    maxLon: -79.95,  // ~9 NM east — visible horizon at this vantage
  },

  /**
   * Longitude range that maps across the full corridor.
   * Should match VIEWING_ZONE min/max.
   */
  frameLonLeft:  -80.12,
  frameLonRight: -79.95,

  /** Info bar height as a fraction of canvas height. */
  infoBarHeightFrac: 0.075,
} as const;

/**
 * Ship sprite scaling — length-proportional display sizes.
 *
 * Disney Dream (339.5 m) is the visual reference: its sprite occupies
 * shipWidthFrac of the canvas at 1920 × 1080 and is the approved visual
 * baseline. All other ships scale linearly from that reference, clamped
 * to the configured min/max so very small or very large ships still read
 * clearly at this display size.
 */
export const SHIP_SCALE = {
  /** Length of the reference ship (Disney Dream) in metres. */
  referenceShipLengthM: 339.5,
  /** Approved display width of the reference ship as a fraction of canvas width. */
  referenceWidthFrac: 0.30,
  /** Minimum allowed display width fraction (smallest ships). */
  minWidthFrac: 0.18,
  /** Maximum allowed display width fraction (largest ships). */
  maxWidthFrac: 0.38,
} as const;

/**
 * Cruise Parade configuration.
 *
 * The parade compresses a realistic afternoon of departures into
 * an accelerated continuous loop. Speed is a real-time multiplier:
 * at 20×, a 14-knot ship crosses the 9-NM visible ocean corridor in
 * about 2.5 minutes of real time rather than 38 minutes.
 */
export const PARADE = {
  /** Real-time multiplier for virtual time. */
  speedMultiplier: 20,
  /**
   * Longitude offset beyond the frame edges where a ship first becomes
   * visible / finally disappears. Controls entry/exit transition distance.
   */
  entryExitLonMargin: 0.03,
  /**
   * Fade zone: when a ship's longitude is within this many degrees of
   * the frame edge, opacity is interpolated from 0 to 1 (or 1 to 0).
   */
  transitionLonWidth: 0.015,
  /** Gap between ships as a fraction of the shortest crossing duration. */
  gapFraction: 0.25,
} as const;

export const ANIMATION = {
  /** Stop dead-reckoning vessels after this many minutes with no update. */
  vesselDeadreckCapMinutes: 5,
  /** Stop dead-reckoning aircraft after this many minutes with no update. */
  aircraftDeadreckCapMinutes: 1,

  /**
   * Show staleness indicator when position age exceeds this factor times the
   * expected refresh interval. At 2×, a vessel that should update every 30s
   * is flagged stale after 60s with no new data.
   */
  stalenessThresholdFactor: 2.0,

  /** Expected refresh intervals — used only for staleness threshold math. */
  vesselRefreshMs: 30_000,
  aircraftRefreshMs: 10_000,

  /**
   * Duration of the position lerp when new data arrives with a different
   * position than dead-reckoning predicted. Smooths over backward jumps.
   */
  positionLerpMs: 1_500,
} as const;
