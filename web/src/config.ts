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
   * URL of the background photograph. Set to a non-null string to use a
   * real image. null → canvas-drawn placeholder sky/ocean.
   */
  BACKGROUND_IMAGE_URL: null as string | null,

  /** Horizon line position as a fraction of canvas height from the top. */
  horizonFrac: 0.52,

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
   * Longitude range that maps to the full canvas width.
   * Ships at frameLonLeft appear at the left edge; frameLonRight at the right edge.
   * Should match VIEWING_ZONE min/max for the frame to contain all qualifying ships.
   */
  frameLonLeft:  -80.12,
  frameLonRight: -79.95,

  /**
   * Vertical position as a fraction of canvas height.
   * Ships near frameLonLeft (close, western) appear lower; ships near
   * frameLonRight (distant, eastern) appear higher (closer to horizon).
   */
  shipNearVerticalFrac: 0.80,
  shipFarVerticalFrac:  0.63,

  /**
   * Sprite height as a fraction of canvas height.
   * Close ships appear larger; distant ships smaller.
   */
  shipNearSizeFrac: 0.12,
  shipFarSizeFrac:  0.04,

  /** Height of the info bar strip in CSS pixels at 1080p. */
  infoBarHeight: 72,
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
