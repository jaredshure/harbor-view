/**
 * Deterministic simulated scenarios for Harbor View 2.0 M1.
 *
 * All position_timestamp values are set relative to Date.now() at module
 * load time so animations start fresh. The snapshot content itself is fixed
 * and deterministic — same vessels on every load for a given scenario.
 */

import { SimVessel, Aircraft, Snapshot } from '../types.js';

const now = Date.now();
const FRESH = now;
const STALE_9MIN = now - 9 * 60 * 1000; // 9 minutes ago — past the 5-min cap

// ─── Vessels ─────────────────────────────────────────────────────────────────

function makeVessel(
  mmsi: string,
  name: string,
  type: SimVessel['vessel_type'],
  lat: number,
  lon: number,
  hdg: number,
  spd: number,
  dest: string,
  origin: string,
  tsMs: number = FRESH,
): SimVessel {
  return {
    mmsi,
    name,
    vessel_type: type,
    ais_type_code: null,
    call_sign: null,
    flag: null,
    length_m: type === 'cruise' ? 294 : null,
    latitude: lat,
    longitude: lon,
    heading_deg: hdg,
    course_over_ground: hdg,
    speed_over_ground: spd,
    nav_status: spd > 0 ? 'underway' : 'at_anchor',
    position_timestamp: tsMs,
    destination: dest,
    origin,
  };
}

// Cruise ships
// Positions chosen so both ships are visible from the vantage at The Palms.
// horizonLeftLon=-80.175, horizonRightLon=-80.030 → ~45–93% of canvas width.
const OCEAN_MAJESTY_ARRIVING = makeVessel(
  '369100001', 'OCEAN MAJESTY', 'cruise',
  26.1150, -80.0620,  // ~3.5 NM out, right-center screen, heading into port
  270, 14.0,
  'PORT EVERGLADES', 'NASSAU',
);

const OCEAN_MAJESTY_ORIGINAL = makeVessel(
  '369100001', 'OCEAN MAJESTY', 'cruise',
  26.1010, -80.0905,
  205, 19.0,
  'NASSAU', 'PORT EVERGLADES',
);

const CARIBBEAN_STAR_DEPARTING = makeVessel(
  '369100002', 'CARIBBEAN STAR', 'cruise',
  26.1280, -80.0420,  // ~5 NM out, far right — heading east, departing
  90, 12.0,
  'COZUMEL', 'PORT EVERGLADES',
);

const CARIBBEAN_STAR_ORIGINAL = makeVessel(
  '369100002', 'CARIBBEAN STAR', 'cruise',
  26.2050, -80.0680,
  25, 17.5,
  'PORT EVERGLADES', 'COZUMEL',
);

const OCEAN_MAJESTY_STALE = makeVessel(
  '369100001', 'OCEAN MAJESTY', 'cruise',
  26.1150, -80.0700,  // right-center, stale position held
  270, 14.0,
  'PORT EVERGLADES', 'NASSAU',
  STALE_9MIN,
);

// Commercial fleet
const MAERSK_HORIZON = makeVessel(
  '369200001', 'MAERSK HORIZON', 'cargo',
  26.1680, -80.0640, 205, 16.0, 'PORT EVERGLADES', 'SAVANNAH',
);
const EVER_GRANITE = makeVessel(
  '369200002', 'EVER GRANITE', 'cargo',
  26.0150, -80.0700, 350, 14.5, 'PORT EVERGLADES', 'FREEPORT',
);
const ATLANTIC_TRADER = makeVessel(
  '369200003', 'ATLANTIC TRADER', 'cargo',
  26.1480, -80.0590, 190, 15.0, 'SAN JUAN', 'PORT EVERGLADES',
);
const STAR_ENDEAVOR = makeVessel(
  '369300001', 'STAR ENDEAVOR', 'tanker',
  26.1250, -80.0420, 160, 11.0, 'TAMPA', 'PORT EVERGLADES',
);
const GULF_VOYAGER = makeVessel(
  '369300002', 'GULF VOYAGER', 'tanker',
  26.0070, -80.0640, 340, 12.0, 'PORT EVERGLADES', 'HOUSTON',
);
const HARBOR_KING = makeVessel(
  '369400001', 'HARBOR KING', 'tug',
  26.0945, -80.0935, 80, 6.5, 'PORT EVERGLADES', 'PORT EVERGLADES',
);
const MISS_CARLA = makeVessel(
  '369400002', 'MISS CARLA', 'tug',
  26.0835, -80.0955, 260, 5.0, 'PORT EVERGLADES', 'PORT EVERGLADES',
);
const EVERGLADES_PILOT = makeVessel(
  '369500001', 'EVERGLADES PILOT', 'pilot',
  26.0906, -80.0880, 270, 9.0, 'PILOT STATION', 'PORT EVERGLADES',
);

const COMMERCIAL_FLEET: SimVessel[] = [
  MAERSK_HORIZON, EVER_GRANITE, ATLANTIC_TRADER,
  STAR_ENDEAVOR, GULF_VOYAGER,
  HARBOR_KING, MISS_CARLA,
  EVERGLADES_PILOT,
];

// Stale commercial vessels
const MAERSK_STALE = makeVessel(
  '369200001', 'MAERSK HORIZON', 'cargo',
  26.1680, -80.0640, 205, 16.0, 'PORT EVERGLADES', 'SAVANNAH', STALE_9MIN,
);
const EVER_GRANITE_STALE = makeVessel(
  '369200002', 'EVER GRANITE', 'cargo',
  26.0150, -80.0700, 350, 14.5, 'PORT EVERGLADES', 'FREEPORT', STALE_9MIN,
);

// ─── Aircraft ─────────────────────────────────────────────────────────────────

function makeAircraft(
  icao24: string,
  callsign: string,
  lat: number,
  lon: number,
  altFt: number,
  hdg: number,
  spd: number,
  tsMs: number = FRESH,
): Aircraft {
  return {
    icao24,
    callsign,
    latitude: lat,
    longitude: lon,
    altitude_ft: altFt,
    heading_deg: hdg,
    course_over_ground: hdg,
    speed_over_ground: spd,
    origin_country: 'United States',
    position_timestamp: tsMs,
  };
}

const AIRCRAFT_FEW: Aircraft[] = [
  makeAircraft('a1b2c3', 'AAL1234', 26.09, -80.060, 3200, 272, 160),
  makeAircraft('b2c3d4', 'DAL567',  26.14, -80.000, 5800, 265, 185),
  makeAircraft('c3d4e5', 'UAL890',  26.18, -79.950, 8100, 258, 210),
];

const AIRCRAFT_DENSE: Aircraft[] = [
  makeAircraft('a1b2c3', 'AAL1234', 26.09, -80.060, 3200, 272, 160),
  makeAircraft('b2c3d4', 'DAL567',  26.14, -80.000, 5800, 265, 185),
  makeAircraft('c3d4e5', 'UAL890',  26.18, -79.950, 8100, 258, 210),
  makeAircraft('d4e5f6', 'SWA2233', 26.06, -80.020, 2800, 280, 145),
  makeAircraft('e5f6a7', 'JBU445',  26.22, -79.920, 6400, 262, 195),
  makeAircraft('f6a7b8', 'AAL980',  26.12, -79.880, 9200, 255, 225),
];

const AIRCRAFT_TWO: Aircraft[] = [
  makeAircraft('a1b2c3', 'AAL1234', 26.09, -80.060, 3200, 272, 160),
  makeAircraft('b2c3d4', 'DAL567',  26.14, -80.000, 5800, 265, 185),
];

// ─── Scenarios ────────────────────────────────────────────────────────────────

export interface Scenario {
  id: string;
  label: string;
  description: string;
  snapshot: Snapshot;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'empty',
    label: 'Empty Harbor',
    description: 'No cruise ships visible — ocean scene only. Full commercial fleet and aircraft in Harbor & Air.',
    snapshot: {
      snapshot_at: now,
      vessels: COMMERCIAL_FLEET,
      aircraft: AIRCRAFT_FEW,
    },
  },
  {
    id: 'single-arrival',
    label: 'Single Arrival',
    description: 'OCEAN MAJESTY approaching Port Everglades from the east.',
    snapshot: {
      snapshot_at: now,
      vessels: [OCEAN_MAJESTY_ARRIVING, ...COMMERCIAL_FLEET.slice(0, 4)],
      aircraft: AIRCRAFT_TWO,
    },
  },
  {
    id: 'multi-cruise',
    label: 'Multi Cruise',
    description: 'OCEAN MAJESTY arriving, CARIBBEAN STAR departing. Full commercial fleet.',
    snapshot: {
      snapshot_at: now,
      vessels: [OCEAN_MAJESTY_ARRIVING, CARIBBEAN_STAR_DEPARTING, ...COMMERCIAL_FLEET],
      aircraft: AIRCRAFT_FEW,
    },
  },
  {
    id: 'air-traffic',
    label: 'Air Traffic',
    description: 'Dense FLL approach traffic. No cruise ships in Living Harbor.',
    snapshot: {
      snapshot_at: now,
      vessels: COMMERCIAL_FLEET,
      aircraft: AIRCRAFT_DENSE,
    },
  },
  {
    id: 'stale',
    label: 'Stale Data',
    description: 'Three vessels with 9-minute-old positions (past the 5-minute dead-reckoning cap).',
    snapshot: {
      snapshot_at: now,
      vessels: [
        OCEAN_MAJESTY_STALE,
        MAERSK_STALE,
        EVER_GRANITE_STALE,
        HARBOR_KING,
        EVERGLADES_PILOT,
      ],
      aircraft: AIRCRAFT_TWO,
    },
  },
  {
    id: 'all',
    label: 'Full Fleet',
    description: 'All vessels and aircraft, all positions fresh.',
    snapshot: {
      snapshot_at: now,
      vessels: [
        OCEAN_MAJESTY_ORIGINAL,
        CARIBBEAN_STAR_ORIGINAL,
        ...COMMERCIAL_FLEET,
      ],
      aircraft: AIRCRAFT_DENSE,
    },
  },
];

export const DEFAULT_SCENARIO_INDEX = 2; // multi-cruise
