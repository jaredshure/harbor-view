/**
 * Normalized data contract for Harbor View 2.0.
 *
 * These interfaces define the shape of data flowing between any data
 * collector (cloud, Pi, RTL-SDR) and the frontend. Neither the frontend
 * nor Cloudflare storage know or care which configuration produced the data.
 *
 * Three conceptual layers:
 *   VesselPosition — high-frequency, per-position timestamp
 *   VesselIdentity — low-frequency, stable vessel metadata
 *   VoyageData     — medium-frequency, voyage-specific fields
 */

export interface VesselPosition {
  mmsi: string;
  latitude: number;
  longitude: number;
  /** Bow direction in degrees, 0=N clockwise. May differ from COG. */
  heading_deg: number | null;
  /** Actual direction of travel (course over ground), 0=N clockwise. */
  course_over_ground: number | null;
  /** Actual speed of travel in knots (speed over ground). */
  speed_over_ground: number | null;
  nav_status: string | null;
  /** Unix ms — when THIS specific position was observed. Not the snapshot time. */
  position_timestamp: number;
}

export interface VesselIdentity {
  mmsi: string;
  name: string;
  vessel_type: 'cruise' | 'cargo' | 'tanker' | 'tug' | 'pilot' | 'unknown';
  ais_type_code: number | null;
  call_sign: string | null;
  flag: string | null;
  length_m: number | null;
}

export interface VoyageData {
  mmsi: string;
  destination: string | null;
  origin: string | null;
  /** Unix ms — when this voyage data was last updated (separate from position). */
  voyage_timestamp: number;
}

export interface Aircraft {
  icao24: string;
  callsign: string | null;
  latitude: number;
  longitude: number;
  altitude_ft: number | null;
  heading_deg: number | null;
  course_over_ground: number | null;
  speed_over_ground: number | null;
  origin_country: string | null;
  /** Unix ms — per-aircraft position freshness, not the snapshot time. */
  position_timestamp: number;
}

/**
 * Unified vessel object for simulation (combines position + identity + voyage).
 * Live data will keep these separate; the frontend merges them at display time.
 *
 * Extended optional fields hold enriched identity and voyage data available
 * from vessel registries or simulated scenarios. All are optional so existing
 * tests and callers that omit them remain valid.
 */
export interface SimVessel extends VesselPosition, VesselIdentity {
  destination: string | null;
  origin: string | null;

  // Enriched vessel identity (from registry or simulated)
  /** IMO number, when known. Not always in the AIS stream; set from registry when matched. */
  imo?: string;
  cruise_line?: string;
  year_built?: number;
  passenger_capacity?: number;
  stateroom_count?: number;
  crew_count?: number;

  // Voyage data (separate from AIS position; scheduled or estimated)
  departed_port?: string;
  departed_time?: string;
  next_port?: string;
  next_port_time?: string;
}

/**
 * A complete data snapshot — what the frontend receives from /api/vessels
 * and /api/aircraft (or from simulated data in M1).
 *
 * Note: snapshot_at records when the snapshot was assembled, which may be
 * later than the oldest position_timestamp within it. Per-object
 * position_timestamp is the authoritative freshness indicator for
 * dead-reckoning and staleness display — not snapshot_at.
 */
export interface Snapshot {
  snapshot_at: number;
  vessels: SimVessel[];
  aircraft: Aircraft[];
}
