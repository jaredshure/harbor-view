/**
 * Dead-reckoning interpolator for smooth vessel and aircraft animation.
 *
 * Dead-reckoning is a display technique for smooth motion between data
 * refreshes — not a truth claim about current position. Authoritative
 * values (info bar, labels) always show the last server-reported data.
 * Stale positions are visually distinguished after the cap is reached.
 */

import { SimVessel, Aircraft } from '../types.js';
import { NM } from '../geometry.js';
import { ANIMATION } from '../config.js';

const KNOTS_TO_MPS = NM / 3600; // 0.5144 m/s per knot

/** Result of a dead-reckoning position query. */
export interface DeadReckPosition {
  lat: number;
  lon: number;
  /** True when the position age exceeds the staleness threshold. */
  isStale: boolean;
  /** True when dead-reckoning has been capped (position holds at last known). */
  isCapped: boolean;
  /** Seconds since this position was reported. */
  ageSec: number;
}

/** State for one tracked vessel. */
interface VesselState {
  mmsi: string;
  lat: number;
  lon: number;
  headingDeg: number;
  speedKn: number;
  positionTimestamp: number;
  capMinutes: number;
}

/** State for one tracked aircraft. */
interface AircraftState {
  icao24: string;
  lat: number;
  lon: number;
  headingDeg: number;
  speedKn: number;
  positionTimestamp: number;
  capMinutes: number;
}

function advancePosition(
  lat: number,
  lon: number,
  headingDeg: number,
  speedKn: number,
  elapsedSec: number,
): [number, number] {
  const distM = speedKn * KNOTS_TO_MPS * elapsedSec;
  const hdgRad = (headingDeg * Math.PI) / 180;
  // Approximate: works well for distances up to ~50 km
  const dLat = (distM * Math.cos(hdgRad)) / 111_320;
  const dLon =
    (distM * Math.sin(hdgRad)) /
    (111_320 * Math.cos((lat * Math.PI) / 180));
  return [lat + dLat, lon + dLon];
}

function queryPosition(
  state: VesselState | AircraftState,
  nowMs: number,
  capMinutes: number,
  staleThresholdMs: number,
): DeadReckPosition {
  const ageSec = (nowMs - state.positionTimestamp) / 1000;
  const capSec = capMinutes * 60;
  const isStale = nowMs - state.positionTimestamp > staleThresholdMs;

  if (ageSec >= capSec) {
    return {
      lat: state.lat,
      lon: state.lon,
      isStale: true,
      isCapped: true,
      ageSec,
    };
  }

  const [lat, lon] = advancePosition(
    state.lat,
    state.lon,
    state.headingDeg,
    state.speedKn,
    ageSec,
  );

  return { lat, lon, isStale, isCapped: false, ageSec };
}

export class VesselInterpolator {
  private states = new Map<string, VesselState>();

  update(vessel: SimVessel): void {
    const existing = this.states.get(vessel.mmsi);
    const heading = vessel.heading_deg ?? vessel.course_over_ground ?? 0;
    const speed = vessel.speed_over_ground ?? 0;

    if (!existing) {
      this.states.set(vessel.mmsi, {
        mmsi: vessel.mmsi,
        lat: vessel.latitude,
        lon: vessel.longitude,
        headingDeg: heading,
        speedKn: speed,
        positionTimestamp: vessel.position_timestamp,
        capMinutes: ANIMATION.vesselDeadreckCapMinutes,
      });
      return;
    }

    // Only update if the incoming data is newer
    if (vessel.position_timestamp > existing.positionTimestamp) {
      existing.lat = vessel.latitude;
      existing.lon = vessel.longitude;
      existing.headingDeg = heading;
      existing.speedKn = speed;
      existing.positionTimestamp = vessel.position_timestamp;
    }
  }

  getPosition(mmsi: string, nowMs: number): DeadReckPosition | null {
    const state = this.states.get(mmsi);
    if (!state) return null;
    return queryPosition(
      state,
      nowMs,
      ANIMATION.vesselDeadreckCapMinutes,
      ANIMATION.vesselRefreshMs * ANIMATION.stalenessThresholdFactor,
    );
  }

  clear(): void {
    this.states.clear();
  }

  removeAbsent(mmsis: Set<string>): void {
    for (const key of this.states.keys()) {
      if (!mmsis.has(key)) this.states.delete(key);
    }
  }
}

export class AircraftInterpolator {
  private states = new Map<string, AircraftState>();

  update(aircraft: Aircraft): void {
    const existing = this.states.get(aircraft.icao24);
    const heading = aircraft.heading_deg ?? aircraft.course_over_ground ?? 0;
    const speed = aircraft.speed_over_ground ?? 0;

    if (!existing) {
      this.states.set(aircraft.icao24, {
        icao24: aircraft.icao24,
        lat: aircraft.latitude,
        lon: aircraft.longitude,
        headingDeg: heading,
        speedKn: speed,
        positionTimestamp: aircraft.position_timestamp,
        capMinutes: ANIMATION.aircraftDeadreckCapMinutes,
      });
      return;
    }

    if (aircraft.position_timestamp > existing.positionTimestamp) {
      existing.lat = aircraft.latitude;
      existing.lon = aircraft.longitude;
      existing.headingDeg = heading;
      existing.speedKn = speed;
      existing.positionTimestamp = aircraft.position_timestamp;
    }
  }

  getPosition(icao24: string, nowMs: number): DeadReckPosition | null {
    const state = this.states.get(icao24);
    if (!state) return null;
    return queryPosition(
      state,
      nowMs,
      ANIMATION.aircraftDeadreckCapMinutes,
      ANIMATION.aircraftRefreshMs * ANIMATION.stalenessThresholdFactor,
    );
  }

  clear(): void {
    this.states.clear();
  }

  removeAbsent(icao24s: Set<string>): void {
    for (const key of this.states.keys()) {
      if (!icao24s.has(key)) this.states.delete(key);
    }
  }
}
