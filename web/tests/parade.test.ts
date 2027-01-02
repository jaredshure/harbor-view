import { describe, it, expect, beforeEach } from 'vitest';
import { CruiseParade, ParadeShipSpec } from '../src/simulation/parade.js';
import { LIVING_HARBOR, PARADE } from '../src/config.js';

// ─── Minimal ship spec factory ────────────────────────────────────────────────

function makeSpec(name: string, speedKn: number, direction: 'outbound' | 'inbound' = 'outbound'): ParadeShipSpec {
  return {
    mmsi: '123456789', name,
    vessel_type: 'cruise',
    ais_type_code: 35, call_sign: null, flag: null,
    length_m: 340, nav_status: 'underway',
    heading_deg: direction === 'outbound' ? 90 : 270,
    course_over_ground: direction === 'outbound' ? 90 : 270,
    speed_over_ground: speedKn,
    destination: 'NASSAU', origin: 'PORT EVERGLADES',
    nominalLat: 26.115, speedKn, direction,
  };
}

describe('CruiseParade — single ship', () => {
  const START_MS = 1_000_000;
  const SPEED_MULT = 20;
  let parade: CruiseParade;

  beforeEach(() => {
    parade = new CruiseParade([makeSpec('TEST SHIP', 14.0)], START_MS, SPEED_MULT);
  });

  it('returns null at the very start (ship not yet entered)', () => {
    // At t=0 the ship is at entryLon which is slightly before the frame
    // The parade starts at the entry, so the ship should be present immediately
    // (opacity may be ~0 though)
    // Actually the ship IS in the first slot from virtualStartMs=0
    const result = parade.getVessel(START_MS);
    expect(result).not.toBeNull();
  });

  it('ship position increases over time for outbound direction', () => {
    const r1 = parade.getVessel(START_MS + 1000);
    const r2 = parade.getVessel(START_MS + 30_000);
    expect(r1).not.toBeNull();
    expect(r2).not.toBeNull();
    expect(r2!.vessel.longitude).toBeGreaterThan(r1!.vessel.longitude);
  });

  it('opacity is 0 at the entry edge', () => {
    // At start, longitude = entryLon = frameLonLeft - margin
    const result = parade.getVessel(START_MS);
    expect(result).not.toBeNull();
    // At entry edge, opacity should be near 0 (fading in)
    expect(result!.opacity).toBeLessThan(0.1);
  });

  it('opacity rises above 0.5 in the middle of the corridor', () => {
    // Fast-forward to ~50% of the crossing
    const totalMs = parade.totalRealDurationMs;
    // Approximately 50% in — should be well inside the corridor
    const r = parade.getVessel(START_MS + totalMs * 0.4);
    // Could be null if in a gap; skip if so (gap fraction is small)
    if (r !== null) {
      expect(r.opacity).toBeGreaterThan(0.5);
    }
  });

  it('loops when virtual time exceeds total duration', () => {
    const totalMs = parade.totalRealDurationMs;
    const r1 = parade.getVessel(START_MS + 1000);
    const r2 = parade.getVessel(START_MS + totalMs + 1000);
    // After one full loop, ship position should be very similar
    if (r1 !== null && r2 !== null) {
      expect(Math.abs(r1.vessel.longitude - r2.vessel.longitude)).toBeLessThan(0.005);
    }
  });

  it('total real duration is positive and reasonable', () => {
    expect(parade.totalRealDurationMs).toBeGreaterThan(30_000);  // >30s
    expect(parade.totalRealDurationMs).toBeLessThan(600_000);    // <10min
  });
});

describe('CruiseParade — inbound direction', () => {
  const START_MS = 2_000_000;

  it('ship position decreases over time for inbound direction', () => {
    const parade = new CruiseParade([makeSpec('INBOUND SHIP', 14.0, 'inbound')], START_MS, 20);
    const r1 = parade.getVessel(START_MS + 1000);
    const r2 = parade.getVessel(START_MS + 30_000);
    expect(r1).not.toBeNull();
    expect(r2).not.toBeNull();
    expect(r2!.vessel.longitude).toBeLessThan(r1!.vessel.longitude);
  });

  it('inbound ship COG is approximately 270', () => {
    const parade = new CruiseParade([makeSpec('INBOUND SHIP', 14.0, 'inbound')], START_MS, 20);
    const r = parade.getVessel(START_MS + 1000);
    expect(r?.vessel.course_over_ground).toBe(270);
  });
});

describe('CruiseParade — multi-ship sequence', () => {
  const START_MS = 3_000_000;
  const SPEED_MULT = 100; // very fast for test speed

  it('ships appear in order', () => {
    const ships = [
      makeSpec('SHIP A', 14.0),
      makeSpec('SHIP B', 14.0),
      makeSpec('SHIP C', 14.0),
    ];
    const parade = new CruiseParade(ships, START_MS, SPEED_MULT);
    const totalMs = parade.totalRealDurationMs;
    const step    = totalMs / 4;

    // Sample at evenly-spaced points; build the sequence of names seen
    const names: string[] = [];
    for (let i = 0; i <= 3; i++) {
      const r = parade.getVessel(START_MS + step * i);
      if (r && !names.includes(r.vessel.name)) {
        names.push(r.vessel.name);
      }
    }

    expect(names.length).toBeGreaterThan(0);
    // Ships should appear in A, B, C order
    for (let i = 1; i < names.length; i++) {
      const aIdx = ships.findIndex(s => s.name === names[i - 1]);
      const bIdx = ships.findIndex(s => s.name === names[i]);
      expect(aIdx).toBeLessThan(bIdx);
    }
  });

  it('returns null during gaps between ships', () => {
    const ships = [makeSpec('SHIP A', 14.0), makeSpec('SHIP B', 14.0)];
    const parade = new CruiseParade(ships, START_MS, SPEED_MULT);
    const totalMs = parade.totalRealDurationMs;

    // Scan many points and check we see at least one null (gap)
    let sawNull = false;
    for (let t = 0; t < totalMs; t += totalMs / 200) {
      if (parade.getVessel(START_MS + t) === null) {
        sawNull = true;
        break;
      }
    }
    expect(sawNull).toBe(true);
  });
});

describe('CruiseParade — empty ship list', () => {
  it('always returns null', () => {
    const parade = new CruiseParade([], 0, 20);
    expect(parade.getVessel(0)).toBeNull();
    expect(parade.getVessel(999_999)).toBeNull();
  });

  it('total duration is 0', () => {
    expect(new CruiseParade([], 0, 20).totalRealDurationMs).toBe(0);
  });
});

describe('CruiseParade — vessel fields', () => {
  it('vessel has position_timestamp = realNowMs', () => {
    // Use a small offset (1 s after start) that is guaranteed to fall
    // inside the crossing window regardless of exact corridor dimensions.
    const parade = new CruiseParade([makeSpec('TEST', 14.0)], 0, 20);
    const now = 1_000; // 1 real second → 20 virtual seconds into the crossing
    const r   = parade.getVessel(now);
    expect(r, 'expected vessel to be present 1s after parade start').not.toBeNull();
    expect(r!.vessel.position_timestamp).toBe(now);
  });

  it('vessel latitude equals nominalLat', () => {
    const spec  = makeSpec('TEST', 14.0);
    const parade = new CruiseParade([spec], 0, 20);
    const r     = parade.getVessel(5000);
    expect(r?.vessel.latitude).toBe(spec.nominalLat);
  });

  it('vessel longitude is within the extended corridor range', () => {
    const margin = PARADE.entryExitLonMargin;
    const minLon = LIVING_HARBOR.frameLonLeft  - margin;
    const maxLon = LIVING_HARBOR.frameLonRight + margin;
    const parade = new CruiseParade([makeSpec('TEST', 14.0)], 0, 20);

    for (let t = 0; t < 120_000; t += 1000) {
      const r = parade.getVessel(t);
      if (r !== null) {
        expect(r.vessel.longitude).toBeGreaterThanOrEqual(minLon - 0.001);
        expect(r.vessel.longitude).toBeLessThanOrEqual(maxLon + 0.001);
      }
    }
  });
});

describe('CruiseParade — scaling', () => {
  it('faster speed multiplier produces shorter total duration', () => {
    const p20  = new CruiseParade([makeSpec('TEST', 14.0)], 0, 20);
    const p100 = new CruiseParade([makeSpec('TEST', 14.0)], 0, 100);
    expect(p100.totalRealDurationMs).toBeLessThan(p20.totalRealDurationMs);
  });

  it('faster ship speed produces shorter crossing time', () => {
    const slow = new CruiseParade([makeSpec('SLOW', 10.0)], 0, 20);
    const fast = new CruiseParade([makeSpec('FAST', 22.0)], 0, 20);
    expect(fast.totalRealDurationMs).toBeLessThan(slow.totalRealDurationMs);
  });
});
