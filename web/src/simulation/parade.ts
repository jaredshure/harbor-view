/**
 * Cruise Parade — accelerated afternoon-of-departures demonstration.
 *
 * The parade compresses a realistic afternoon departure sequence into
 * an accelerated continuous loop using virtual time. Ships enter from
 * the left (outbound, COG ≈ 90°) or right (inbound, COG ≈ 270°) edge
 * of the viewing corridor, cross the scene, then exit the opposite edge.
 *
 * The engine is self-contained: each call to getVessel(realNowMs) returns
 * the full SimVessel with computed position, or null during inter-ship gaps.
 * The LivingHarborView uses this result directly — no interpolator needed.
 *
 * Crossings use virtual time:
 *   virtualElapsed = (realNowMs - startRealMs) × speedMultiplier
 *
 * Entry/exit opacity fades over PARADE.transitionLonWidth degrees of longitude
 * so ships materialize and dissolve naturally at the frame edges.
 */

import type { SimVessel } from '../types.js';
import { LIVING_HARBOR, PARADE } from '../config.js';

// ─── Approx NM per degree longitude at lat 26° ───────────────────────────────

const NM_PER_DEG_LON = Math.cos(26.1 * Math.PI / 180) * 60; // ≈ 53.9

/**
 * Actual nautical crossing time in milliseconds.
 * This equals the virtual ms that crossing occupies in the parade timeline
 * (virtual time maps 1:1 to real nautical time; the speedMultiplier only
 * determines how many real ms elapse per virtual ms, not the shape of the
 * crossing itself).
 */
function crossingVirtualMs(lonDelta: number, speedKn: number): number {
  const hours = (Math.abs(lonDelta) * NM_PER_DEG_LON) / speedKn;
  return hours * 3_600_000;
}

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Per-ship specification for the parade. The position fields (lat, lon,
 * position_timestamp) are computed at runtime — they must not be set here.
 * All other SimVessel fields can be pre-populated with enriched identity
 * and voyage data.
 */
export type ParadeShipSpec = Omit<SimVessel, 'latitude' | 'longitude' | 'position_timestamp'> & {
  /** Nominal latitude used for the parade simulation. */
  nominalLat: number;
  /** Speed in knots used to compute crossing time. */
  speedKn: number;
  /** 'outbound': enters left (west), exits right (east); 'inbound': reverse. */
  direction: 'outbound' | 'inbound';
};

export interface ParadeResult {
  vessel: SimVessel;
  /** Transition opacity: 0–1. Fades in on entry, fades out on exit. */
  opacity: number;
}

interface SlotTiming {
  spec: ParadeShipSpec;
  /** Virtual ms at which this ship enters its entry longitude. */
  virtualStartMs: number;
  /** Virtual ms duration of the full entry→exit crossing. */
  virtualCrossDurationMs: number;
  /** Real ms duration of the gap AFTER this ship before the next. */
  realGapMs: number;
}

// ─── CruiseParade ─────────────────────────────────────────────────────────────

export class CruiseParade {
  private readonly startRealMs: number;
  private readonly slots: SlotTiming[];
  private readonly totalVirtualMs: number;
  private readonly speedMultiplier: number;

  /** Longitude just beyond the left (west) edge of the corridor. Outbound entry. */
  private readonly entryLon: number;
  /** Longitude just beyond the right (east) edge of the corridor. Inbound entry. */
  private readonly exitLon: number;

  constructor(ships: ParadeShipSpec[], startRealMs: number, speedMultiplier?: number) {
    this.startRealMs = startRealMs;
    this.speedMultiplier = speedMultiplier ?? PARADE.speedMultiplier;

    const margin = PARADE.entryExitLonMargin;
    this.entryLon = LIVING_HARBOR.frameLonLeft  - margin;
    this.exitLon  = LIVING_HARBOR.frameLonRight + margin;

    const totalLonTravel = this.exitLon - this.entryLon; // positive

    this.slots = [];
    let virtualCursor = 0;

    for (const spec of ships) {
      // virtualCrossDurationMs = actual nautical crossing time in ms.
      // Virtual time moves at speedMultiplier × real time, so this slot
      // occupies virtualCrossDurationMs / speedMultiplier real ms.
      const virtualCrossDurationMs = crossingVirtualMs(totalLonTravel, spec.speedKn);
      const realCrossDurationMs    = virtualCrossDurationMs / this.speedMultiplier;

      // Gap: at least 3 real seconds, or gapFraction of the real crossing time
      const realGapMs    = Math.max(3_000, realCrossDurationMs * PARADE.gapFraction);
      const virtualGapMs = realGapMs * this.speedMultiplier;

      this.slots.push({
        spec,
        virtualStartMs: virtualCursor,
        virtualCrossDurationMs,
        realGapMs,
      });

      virtualCursor += virtualCrossDurationMs + virtualGapMs;
    }

    this.totalVirtualMs = virtualCursor;
  }

  /** Total wall-clock duration of one parade loop in real milliseconds. */
  get totalRealDurationMs(): number {
    return this.totalVirtualMs / this.speedMultiplier;
  }

  /**
   * Returns the current vessel state and opacity, or null during inter-ship
   * gaps. Automatically loops when virtual time exceeds totalVirtualMs.
   */
  getVessel(realNowMs: number): ParadeResult | null {
    if (this.slots.length === 0) return null;

    const rawVirtual = (realNowMs - this.startRealMs) * this.speedMultiplier;
    // Handle negative (parade not started yet) by starting from 0
    const virtualElapsed = this.totalVirtualMs > 0
      ? ((rawVirtual % this.totalVirtualMs) + this.totalVirtualMs) % this.totalVirtualMs
      : 0;

    for (const slot of this.slots) {
      const slotEnd = slot.virtualStartMs + slot.virtualCrossDurationMs;
      if (virtualElapsed < slot.virtualStartMs) break; // still in previous gap
      if (virtualElapsed >= slotEnd) continue;          // this slot is past

      // We're in this slot's crossing window
      const progress = (virtualElapsed - slot.virtualStartMs) / slot.virtualCrossDurationMs;
      const spec = slot.spec;

      let lon: number;
      let cog: number;

      if (spec.direction === 'outbound') {
        lon = this.entryLon + progress * (this.exitLon - this.entryLon);
        cog = 90;
      } else {
        lon = this.exitLon - progress * (this.exitLon - this.entryLon);
        cog = 270;
      }

      const opacity = computeOpacity(lon, spec.direction, this.entryLon, this.exitLon);

      const vessel: SimVessel = {
        ...spec,
        latitude: spec.nominalLat,
        longitude: lon,
        course_over_ground: cog,
        heading_deg: cog,
        position_timestamp: realNowMs,
      };

      return { vessel, opacity };
    }

    return null; // gap period
  }
}

// ─── Opacity helper ───────────────────────────────────────────────────────────

function computeOpacity(
  lon: number,
  direction: 'outbound' | 'inbound',
  entryLon: number,
  exitLon: number,
): number {
  const fadeWidth = PARADE.transitionLonWidth;

  let fadeInT: number;
  let fadeOutT: number;

  if (direction === 'outbound') {
    // Entry at entryLon (west), exit at exitLon (east)
    fadeInT  = (lon - entryLon) / fadeWidth;
    fadeOutT = (exitLon - lon)  / fadeWidth;
  } else {
    // Entry at exitLon (east), exit at entryLon (west)
    fadeInT  = (exitLon - lon) / fadeWidth;
    fadeOutT = (lon - entryLon) / fadeWidth;
  }

  return Math.min(1, Math.max(0, Math.min(fadeInT, fadeOutT)));
}
