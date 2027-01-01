/**
 * Dead-reckoning interpolator for smooth vessel and aircraft animation.
 *
 * Dead-reckoning is a display technique for smooth motion between data
 * refreshes — not a truth claim about current position. Authoritative
 * values (info bar, labels) always show the last server-reported data.
 * Stale positions are visually distinguished after the cap is reached.
 *
 * Course over ground (COG) is preferred over heading for positional
 * extrapolation. Heading describes where the bow points; COG describes
 * the actual track through the water — the right input for position math.
 *
 * When new data arrives with a position that differs from where dead-reckoning
 * placed the vessel, a short lerp smooths the transition rather than snapping.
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

interface VesselState {
  mmsi: string;
  lat: number;
  lon: number;
  cogDeg: number;   // course over ground — used for positional DR
  speedKn: number;
  positionTimestamp: number;
  // Lerp state: smooths position jumps when new data arrives
  lerpFromLat: number | null;
  lerpFromLon: number | null;
  lerpStartMs: number | null;
}

interface AircraftState {
  icao24: string;
  lat: number;
  lon: number;
  cogDeg: number;
  speedKn: number;
  positionTimestamp: number;
  lerpFromLat: number | null;
  lerpFromLon: number | null;
  lerpStartMs: number | null;
}

export function advancePosition(
  lat: number,
  lon: number,
  cogDeg: number,
  speedKn: number,
  elapsedSec: number,
): [number, number] {
  const distM = speedKn * KNOTS_TO_MPS * elapsedSec;
  const cogRad = (cogDeg * Math.PI) / 180;
  // Flat-earth approximation — accurate to within 0.1% for distances < 50 km
  const dLat = (distM * Math.cos(cogRad)) / 111_320;
  const dLon =
    (distM * Math.sin(cogRad)) /
    (111_320 * Math.cos((lat * Math.PI) / 180));
  return [lat + dLat, lon + dLon];
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export class VesselInterpolator {
  private states = new Map<string, VesselState>();

  update(vessel: SimVessel): void {
    const existing = this.states.get(vessel.mmsi);
    // Prefer COG for movement math; fall back to heading if COG absent
    const cog = vessel.course_over_ground ?? vessel.heading_deg ?? 0;
    const speed = vessel.speed_over_ground ?? 0;

    if (!existing) {
      this.states.set(vessel.mmsi, {
        mmsi: vessel.mmsi,
        lat: vessel.latitude,
        lon: vessel.longitude,
        cogDeg: cog,
        speedKn: speed,
        positionTimestamp: vessel.position_timestamp,
        lerpFromLat: null,
        lerpFromLon: null,
        lerpStartMs: null,
      });
      return;
    }

    // Only update if the incoming data is newer
    if (vessel.position_timestamp <= existing.positionTimestamp) return;

    const nowMs = Date.now();
    const ageSec = (nowMs - existing.positionTimestamp) / 1000;
    const capSec = ANIMATION.vesselDeadreckCapMinutes * 60;

    // Capture current DR position to lerp from, preventing backward jumps
    if (existing.speedKn > 0) {
      const effectiveAge = Math.min(ageSec, capSec);
      const [curLat, curLon] = advancePosition(
        existing.lat, existing.lon, existing.cogDeg, existing.speedKn, effectiveAge,
      );
      const deltaLat = Math.abs(vessel.latitude - curLat);
      const deltaLon = Math.abs(vessel.longitude - curLon);
      if (deltaLat > 0.00005 || deltaLon > 0.00005) { // ~5 m threshold
        existing.lerpFromLat = curLat;
        existing.lerpFromLon = curLon;
        existing.lerpStartMs = nowMs;
      }
    }

    existing.lat = vessel.latitude;
    existing.lon = vessel.longitude;
    existing.cogDeg = cog;
    existing.speedKn = speed;
    existing.positionTimestamp = vessel.position_timestamp;
  }

  getPosition(mmsi: string, nowMs: number): DeadReckPosition | null {
    const state = this.states.get(mmsi);
    if (!state) return null;

    const ageSec = (nowMs - state.positionTimestamp) / 1000;
    const capSec = ANIMATION.vesselDeadreckCapMinutes * 60;
    const staleThresholdMs = ANIMATION.vesselRefreshMs * ANIMATION.stalenessThresholdFactor;
    const isStale = nowMs - state.positionTimestamp > staleThresholdMs;

    if (ageSec >= capSec) {
      return { lat: state.lat, lon: state.lon, isStale: true, isCapped: true, ageSec };
    }

    const [drLat, drLon] = advancePosition(
      state.lat, state.lon, state.cogDeg, state.speedKn, ageSec,
    );

    // Apply lerp if active — smoothly transition from pre-update DR to new DR
    if (state.lerpFromLat !== null && state.lerpStartMs !== null && state.lerpFromLon !== null) {
      const lerpElapsed = nowMs - state.lerpStartMs;
      if (lerpElapsed < ANIMATION.positionLerpMs) {
        const ease = smoothstep(Math.min(1, lerpElapsed / ANIMATION.positionLerpMs));
        return {
          lat: state.lerpFromLat + (drLat - state.lerpFromLat) * ease,
          lon: state.lerpFromLon + (drLon - state.lerpFromLon) * ease,
          isStale,
          isCapped: false,
          ageSec,
        };
      }
      // Lerp complete — clear state
      state.lerpFromLat = null;
      state.lerpFromLon = null;
      state.lerpStartMs = null;
    }

    return { lat: drLat, lon: drLon, isStale, isCapped: false, ageSec };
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
    const cog = aircraft.course_over_ground ?? aircraft.heading_deg ?? 0;
    const speed = aircraft.speed_over_ground ?? 0;

    if (!existing) {
      this.states.set(aircraft.icao24, {
        icao24: aircraft.icao24,
        lat: aircraft.latitude,
        lon: aircraft.longitude,
        cogDeg: cog,
        speedKn: speed,
        positionTimestamp: aircraft.position_timestamp,
        lerpFromLat: null,
        lerpFromLon: null,
        lerpStartMs: null,
      });
      return;
    }

    if (aircraft.position_timestamp <= existing.positionTimestamp) return;

    const nowMs = Date.now();
    const ageSec = (nowMs - existing.positionTimestamp) / 1000;
    const capSec = ANIMATION.aircraftDeadreckCapMinutes * 60;

    if (existing.speedKn > 0) {
      const effectiveAge = Math.min(ageSec, capSec);
      const [curLat, curLon] = advancePosition(
        existing.lat, existing.lon, existing.cogDeg, existing.speedKn, effectiveAge,
      );
      const deltaLat = Math.abs(aircraft.latitude - curLat);
      const deltaLon = Math.abs(aircraft.longitude - curLon);
      if (deltaLat > 0.00005 || deltaLon > 0.00005) {
        existing.lerpFromLat = curLat;
        existing.lerpFromLon = curLon;
        existing.lerpStartMs = nowMs;
      }
    }

    existing.lat = aircraft.latitude;
    existing.lon = aircraft.longitude;
    existing.cogDeg = cog;
    existing.speedKn = speed;
    existing.positionTimestamp = aircraft.position_timestamp;
  }

  getPosition(icao24: string, nowMs: number): DeadReckPosition | null {
    const state = this.states.get(icao24);
    if (!state) return null;

    const ageSec = (nowMs - state.positionTimestamp) / 1000;
    const capSec = ANIMATION.aircraftDeadreckCapMinutes * 60;
    const staleThresholdMs = ANIMATION.aircraftRefreshMs * ANIMATION.stalenessThresholdFactor;
    const isStale = nowMs - state.positionTimestamp > staleThresholdMs;

    if (ageSec >= capSec) {
      return { lat: state.lat, lon: state.lon, isStale: true, isCapped: true, ageSec };
    }

    const [drLat, drLon] = advancePosition(
      state.lat, state.lon, state.cogDeg, state.speedKn, ageSec,
    );

    if (state.lerpFromLat !== null && state.lerpStartMs !== null && state.lerpFromLon !== null) {
      const lerpElapsed = nowMs - state.lerpStartMs;
      if (lerpElapsed < ANIMATION.positionLerpMs) {
        const ease = smoothstep(Math.min(1, lerpElapsed / ANIMATION.positionLerpMs));
        return {
          lat: state.lerpFromLat + (drLat - state.lerpFromLat) * ease,
          lon: state.lerpFromLon + (drLon - state.lerpFromLon) * ease,
          isStale,
          isCapped: false,
          ageSec,
        };
      }
      state.lerpFromLat = null;
      state.lerpFromLon = null;
      state.lerpStartMs = null;
    }

    return { lat: drLat, lon: drLon, isStale, isCapped: false, ageSec };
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
