import { describe, it, expect } from 'vitest';
import { selectDisplayShip } from '../src/views/ship-selection.js';
import type { SimVessel } from '../src/types.js';

// LIVING_HARBOR.VIEWING_ZONE: minLat=25.90, maxLat=26.40, minLon=-80.12, maxLon=-79.95

function makeCruiseShip(mmsi: string, lat: number, lon: number): SimVessel {
  return {
    mmsi,
    name: `SHIP ${mmsi}`,
    vessel_type: 'cruise',
    ais_type_code: null,
    call_sign: null,
    flag: null,
    length_m: 294,
    latitude: lat,
    longitude: lon,
    heading_deg: 270,
    course_over_ground: 270,
    speed_over_ground: 14.0,
    nav_status: 'underway',
    position_timestamp: Date.now(),
    destination: 'PORT EVERGLADES',
    origin: 'NASSAU',
  };
}

function makeCargoShip(mmsi: string): SimVessel {
  return {
    mmsi,
    name: `CARGO ${mmsi}`,
    vessel_type: 'cargo',
    ais_type_code: null,
    call_sign: null,
    flag: null,
    length_m: null,
    latitude: 26.1,
    longitude: -80.05, // within zone
    heading_deg: 0,
    course_over_ground: 0,
    speed_over_ground: 12.0,
    nav_status: 'underway',
    position_timestamp: Date.now(),
    destination: null,
    origin: null,
  };
}

// Positions within the viewing zone
const IN_ZONE_LAT = 26.10;
const IN_ZONE_LON = -80.05;

// Position outside the zone (too far east)
const OUT_ZONE_LON_EAST = -79.80;
// Position outside the zone (too far south)
const OUT_ZONE_LAT_SOUTH = 25.50;

describe('selectDisplayShip', () => {
  it('returns null when vessel list is empty', () => {
    const result = selectDisplayShip([], null);
    expect(result.ship).toBeNull();
    expect(result.newMmsi).toBeNull();
  });

  it('returns null when no cruise ships are in the list', () => {
    const result = selectDisplayShip([makeCargoShip('C1'), makeCargoShip('C2')], null);
    expect(result.ship).toBeNull();
    expect(result.newMmsi).toBeNull();
  });

  it('returns null when cruise ships exist but all are outside the viewing zone', () => {
    const outsideEast = makeCruiseShip('OUT1', IN_ZONE_LAT, OUT_ZONE_LON_EAST);
    const outsideSouth = makeCruiseShip('OUT2', OUT_ZONE_LAT_SOUTH, IN_ZONE_LON);
    const result = selectDisplayShip([outsideEast, outsideSouth], null);
    expect(result.ship).toBeNull();
    expect(result.newMmsi).toBeNull();
  });

  it('returns the cruise ship when exactly one is in the zone', () => {
    const ship = makeCruiseShip('A1', IN_ZONE_LAT, IN_ZONE_LON);
    const result = selectDisplayShip([makeCargoShip('C1'), ship], null);
    expect(result.ship?.mmsi).toBe('A1');
    expect(result.newMmsi).toBe('A1');
  });

  it('returns the first qualifying ship (deterministic) when no current ship', () => {
    const shipA = makeCruiseShip('A1', IN_ZONE_LAT, IN_ZONE_LON);
    const shipB = makeCruiseShip('B2', 26.20, -80.03);
    const result = selectDisplayShip([shipA, shipB], null);
    // A1 is first in list
    expect(result.newMmsi).toBe('A1');
  });

  it('retains the current ship when it is still in the zone', () => {
    const shipA = makeCruiseShip('A1', IN_ZONE_LAT, IN_ZONE_LON);
    const shipB = makeCruiseShip('B2', 26.20, -80.03);

    // First selection — picks A1
    const r1 = selectDisplayShip([shipA, shipB], null);
    expect(r1.newMmsi).toBe('A1');

    // Second call with A1 as current — retains A1 even though B2 is also valid
    const r2 = selectDisplayShip([shipA, shipB], r1.newMmsi);
    expect(r2.newMmsi).toBe('A1');
    expect(r2.ship?.mmsi).toBe('A1');
  });

  it('switches to another ship when the current one leaves the zone', () => {
    const shipA = makeCruiseShip('A1', IN_ZONE_LAT, IN_ZONE_LON);
    const shipB = makeCruiseShip('B2', 26.20, -80.03);

    const r1 = selectDisplayShip([shipA, shipB], null);
    expect(r1.newMmsi).toBe('A1');

    // A1 moved outside the zone
    const shipAOutside = makeCruiseShip('A1', IN_ZONE_LAT, OUT_ZONE_LON_EAST);
    const r2 = selectDisplayShip([shipAOutside, shipB], r1.newMmsi);
    expect(r2.newMmsi).toBe('B2');
    expect(r2.ship?.mmsi).toBe('B2');
  });

  it('returns null when the current ship leaves and no others qualify', () => {
    const shipA = makeCruiseShip('A1', IN_ZONE_LAT, IN_ZONE_LON);
    const r1 = selectDisplayShip([shipA], null);
    expect(r1.newMmsi).toBe('A1');

    const shipAOutside = makeCruiseShip('A1', IN_ZONE_LAT, OUT_ZONE_LON_EAST);
    const r2 = selectDisplayShip([shipAOutside], r1.newMmsi);
    expect(r2.ship).toBeNull();
    expect(r2.newMmsi).toBeNull();
  });

  it('ignores the current MMSI when it is not in the candidate list at all', () => {
    const shipB = makeCruiseShip('B2', IN_ZONE_LAT, IN_ZONE_LON);
    // currentMmsi points to a ship that no longer appears in the snapshot
    const result = selectDisplayShip([shipB], 'GONE_SHIP');
    expect(result.newMmsi).toBe('B2');
  });

  it('respects zone lat boundaries', () => {
    const tooFarNorth = makeCruiseShip('N1', 26.50, IN_ZONE_LON); // above maxLat=26.40
    const tooFarSouth = makeCruiseShip('S1', 25.80, IN_ZONE_LON); // below minLat=25.90
    const inZone = makeCruiseShip('OK', 26.10, IN_ZONE_LON);
    const result = selectDisplayShip([tooFarNorth, tooFarSouth, inZone], null);
    expect(result.newMmsi).toBe('OK');
  });
});
