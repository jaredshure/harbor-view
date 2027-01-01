import { describe, it, expect, beforeEach } from 'vitest';
import { VesselInterpolator, AircraftInterpolator, advancePosition } from '../src/animation/interpolator.js';
import type { SimVessel, Aircraft } from '../src/types.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeVessel(overrides: Partial<SimVessel> & { mmsi: string; position_timestamp: number }): SimVessel {
  return {
    name: 'TEST VESSEL',
    vessel_type: 'cargo',
    ais_type_code: null,
    call_sign: null,
    flag: null,
    length_m: null,
    latitude: 26.0,
    longitude: -80.0,
    heading_deg: 0,
    course_over_ground: 0,
    speed_over_ground: 0,
    nav_status: null,
    destination: null,
    origin: null,
    ...overrides,
  };
}

function makeAircraft(overrides: Partial<Aircraft> & { icao24: string; position_timestamp: number }): Aircraft {
  return {
    callsign: 'TEST01',
    latitude: 26.0,
    longitude: -80.0,
    altitude_ft: 5000,
    heading_deg: 0,
    course_over_ground: 0,
    speed_over_ground: 0,
    origin_country: 'United States',
    ...overrides,
  };
}

// ─── advancePosition ─────────────────────────────────────────────────────────

describe('advancePosition', () => {
  it('does not move a stationary vessel', () => {
    const [lat, lon] = advancePosition(26.0, -80.0, 90, 0, 3600);
    expect(lat).toBeCloseTo(26.0, 5);
    expect(lon).toBeCloseTo(-80.0, 5);
  });

  it('moves eastward for COG=90°', () => {
    const [lat, lon] = advancePosition(26.0, -80.0, 90, 10, 3600); // 10 kn for 1 hour
    expect(lon).toBeGreaterThan(-80.0); // moved east
    expect(Math.abs(lat - 26.0)).toBeLessThan(0.001); // barely moved lat
  });

  it('moves northward for COG=0°', () => {
    const [lat, lon] = advancePosition(26.0, -80.0, 0, 10, 3600);
    expect(lat).toBeGreaterThan(26.0); // moved north
    expect(Math.abs(lon - (-80.0))).toBeLessThan(0.001); // barely moved lon
  });

  it('moves westward for COG=270°', () => {
    const [lat, lon] = advancePosition(26.0, -80.0, 270, 10, 3600);
    expect(lon).toBeLessThan(-80.0); // moved west
  });
});

// ─── VesselInterpolator ───────────────────────────────────────────────────────

describe('VesselInterpolator', () => {
  let interp: VesselInterpolator;

  beforeEach(() => {
    interp = new VesselInterpolator();
  });

  it('returns null for an unknown vessel', () => {
    expect(interp.getPosition('unknown', Date.now())).toBeNull();
  });

  it('returns null after clear()', () => {
    const ts = Date.now() - 1000;
    interp.update(makeVessel({ mmsi: '1', position_timestamp: ts }));
    interp.clear();
    expect(interp.getPosition('1', Date.now())).toBeNull();
  });

  it('returns starting position immediately after update', () => {
    const ts = Date.now();
    interp.update(makeVessel({ mmsi: '1', latitude: 26.1, longitude: -80.05, position_timestamp: ts }));
    const pos = interp.getPosition('1', ts);
    expect(pos).not.toBeNull();
    expect(pos!.lat).toBeCloseTo(26.1, 5);
    expect(pos!.lon).toBeCloseTo(-80.05, 5);
  });

  it('uses course_over_ground for dead-reckoning, not heading_deg', () => {
    const ts = Date.now() - 60_000; // 60 s ago
    interp.update(makeVessel({
      mmsi: '1',
      latitude: 26.0,
      longitude: -80.0,
      heading_deg: 0,          // north — would increase lat
      course_over_ground: 90,  // east — should increase lon
      speed_over_ground: 10,
      position_timestamp: ts,
    }));
    const pos = interp.getPosition('1', Date.now());
    expect(pos).not.toBeNull();
    // Should be east of start
    expect(pos!.lon).toBeGreaterThan(-80.0);
    // Latitude should be nearly unchanged
    expect(Math.abs(pos!.lat - 26.0)).toBeLessThan(0.01);
  });

  it('holds position at cap boundary (isCapped=true)', () => {
    // Position timestamp far enough in the past to exceed the 5-minute cap
    const ts = Date.now() - 10 * 60 * 1000; // 10 min ago
    interp.update(makeVessel({
      mmsi: '1',
      latitude: 26.0,
      longitude: -80.0,
      course_over_ground: 90,
      speed_over_ground: 20, // fast — would drift far if cap weren't applied
      position_timestamp: ts,
    }));
    const now = Date.now();
    const pos = interp.getPosition('1', now);
    expect(pos).not.toBeNull();
    expect(pos!.isCapped).toBe(true);
    expect(pos!.isStale).toBe(true);
    // Position should be the reported position, not the extrapolated one
    expect(pos!.lat).toBeCloseTo(26.0, 5);
    expect(pos!.lon).toBeCloseTo(-80.0, 5);
  });

  it('flags isStale when position age exceeds staleness threshold', () => {
    // ANIMATION.vesselRefreshMs=30000, stalenessThresholdFactor=2 → stale after 60s
    const ts = Date.now() - 90_000; // 90 s ago — past the 60 s threshold, within 5 min cap
    interp.update(makeVessel({
      mmsi: '1',
      course_over_ground: 90,
      speed_over_ground: 5,
      position_timestamp: ts,
    }));
    const pos = interp.getPosition('1', Date.now());
    expect(pos).not.toBeNull();
    expect(pos!.isStale).toBe(true);
    expect(pos!.isCapped).toBe(false); // within 5-min cap
  });

  it('is not stale for a fresh position', () => {
    const ts = Date.now() - 10_000; // 10 s ago — well within 60 s threshold
    interp.update(makeVessel({ mmsi: '1', position_timestamp: ts }));
    const pos = interp.getPosition('1', Date.now());
    expect(pos).not.toBeNull();
    expect(pos!.isStale).toBe(false);
  });

  it('ignores updates with older timestamps', () => {
    const tsNewer = Date.now() - 10_000;
    const tsOlder = Date.now() - 30_000;
    interp.update(makeVessel({ mmsi: '1', latitude: 26.1, longitude: -80.1, position_timestamp: tsNewer }));
    interp.update(makeVessel({ mmsi: '1', latitude: 26.9, longitude: -79.0, position_timestamp: tsOlder }));
    const pos = interp.getPosition('1', Date.now());
    expect(pos).not.toBeNull();
    // Should still be near the first (newer) position
    expect(pos!.lat).toBeCloseTo(26.1, 1);
  });

  it('removes vessels absent from the given MMSI set', () => {
    const ts = Date.now();
    interp.update(makeVessel({ mmsi: 'A', position_timestamp: ts }));
    interp.update(makeVessel({ mmsi: 'B', position_timestamp: ts }));
    interp.removeAbsent(new Set(['A']));
    expect(interp.getPosition('A', Date.now())).not.toBeNull();
    expect(interp.getPosition('B', Date.now())).toBeNull();
  });

  it('advances position proportionally to elapsed time', () => {
    const ts = Date.now() - 30_000; // 30 s ago
    interp.update(makeVessel({
      mmsi: '1',
      latitude: 26.0,
      longitude: -80.0,
      course_over_ground: 90, // east
      speed_over_ground: 10,  // 10 knots
      position_timestamp: ts,
    }));
    const pos30 = interp.getPosition('1', Date.now());
    expect(pos30).not.toBeNull();
    // At 10 kn for 30 s: distance ≈ 10 × 1852/3600 × 30 = 154 m
    // In degrees lon at lat 26°: 154 / 100080 ≈ 0.00154°
    expect(pos30!.lon - (-80.0)).toBeCloseTo(0.00154, 3);
  });
});

// ─── AircraftInterpolator ─────────────────────────────────────────────────────

describe('AircraftInterpolator', () => {
  let interp: AircraftInterpolator;

  beforeEach(() => {
    interp = new AircraftInterpolator();
  });

  it('returns null for an unknown aircraft', () => {
    expect(interp.getPosition('unknown', Date.now())).toBeNull();
  });

  it('uses COG for dead-reckoning', () => {
    const ts = Date.now() - 30_000;
    interp.update(makeAircraft({
      icao24: 'a1',
      latitude: 26.0,
      longitude: -80.0,
      heading_deg: 0,
      course_over_ground: 90,
      speed_over_ground: 200,
      position_timestamp: ts,
    }));
    const pos = interp.getPosition('a1', Date.now());
    expect(pos!.lon).toBeGreaterThan(-80.0);
    expect(Math.abs(pos!.lat - 26.0)).toBeLessThan(0.05);
  });

  it('caps at 1 minute (aircraft cap)', () => {
    const ts = Date.now() - 5 * 60 * 1000; // 5 min — past aircraft 1-min cap
    interp.update(makeAircraft({
      icao24: 'a1',
      latitude: 26.0,
      longitude: -80.0,
      speed_over_ground: 500,
      position_timestamp: ts,
    }));
    const pos = interp.getPosition('a1', Date.now());
    expect(pos!.isCapped).toBe(true);
    expect(pos!.lat).toBeCloseTo(26.0, 5);
    expect(pos!.lon).toBeCloseTo(-80.0, 5);
  });

  it('clears on clear()', () => {
    interp.update(makeAircraft({ icao24: 'a1', position_timestamp: Date.now() }));
    interp.clear();
    expect(interp.getPosition('a1', Date.now())).toBeNull();
  });
});
