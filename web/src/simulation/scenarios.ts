/**
 * Deterministic simulated scenarios for Harbor View 2.0.
 *
 * Each scenario produces a fresh Snapshot on every call to makeSnapshot(),
 * stamping position_timestamp values relative to Date.now(). This ensures
 * scenarios remain continuously runnable — switching to a scenario after
 * the app has been open for hours still produces fresh positions.
 *
 * Exception: the "Stale Data" scenario intentionally stamps positions 9
 * minutes in the past regardless of when it is applied.
 */

import { SimVessel, Aircraft, Snapshot } from '../types.js';
import { CruiseParade, ParadeShipSpec } from './parade.js';

// ─── Vessel factory ──────────────────────────────────────────────────────────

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
  tsMs: number,
): SimVessel {
  return {
    mmsi, name,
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

function makeAircraft(
  icao24: string,
  callsign: string,
  lat: number,
  lon: number,
  altFt: number,
  hdg: number,
  spd: number,
  tsMs: number,
): Aircraft {
  return {
    icao24, callsign,
    latitude: lat, longitude: lon,
    altitude_ft: altFt,
    heading_deg: hdg,
    course_over_ground: hdg,
    speed_over_ground: spd,
    origin_country: 'United States',
    position_timestamp: tsMs,
  };
}

// ─── Vessel position data ────────────────────────────────────────────────────
// Positions: lat, lon, heading, speed, dest, origin
// Ships are within the Living Harbor viewing zone (lon -80.12 to -79.95)
// and within the Harbor & Air 8 NM seaward range.

type VD = [number, number, number, number, string, string]; // lat, lon, hdg, spd, dest, origin

const POS = {
  // Cruise ships approaching or departing Port Everglades
  OCEAN_MAJESTY_ARRIVING:   [26.1150, -80.0620, 270, 14.0, 'PORT EVERGLADES', 'NASSAU'] as VD,
  OCEAN_MAJESTY_STALE_POS:  [26.1150, -80.0700, 270, 14.0, 'PORT EVERGLADES', 'NASSAU'] as VD,
  OCEAN_MAJESTY_FULL:       [26.1010, -80.0300, 270, 19.0, 'PORT EVERGLADES', 'NASSAU'] as VD,
  // CARIBBEAN_STAR sits farther east so both ships spread across the Living Harbor frame
  CARIBBEAN_STAR_DEPARTING: [26.1280, -80.0050,  90, 12.0, 'COZUMEL', 'PORT EVERGLADES'] as VD,
  CARIBBEAN_STAR_FULL:      [26.2050, -79.9700,  25, 17.5, 'PORT EVERGLADES', 'COZUMEL'] as VD,

  // Commercial fleet (Harbor & Air only)
  MAERSK_HORIZON:    [26.1680, -80.0640, 205, 16.0, 'PORT EVERGLADES', 'SAVANNAH'] as VD,
  EVER_GRANITE:      [26.0150, -80.0700, 350, 14.5, 'PORT EVERGLADES', 'FREEPORT'] as VD,
  ATLANTIC_TRADER:   [26.1480, -80.0590, 190, 15.0, 'SAN JUAN', 'PORT EVERGLADES'] as VD,
  STAR_ENDEAVOR:     [26.1250, -80.0420, 160, 11.0, 'TAMPA', 'PORT EVERGLADES'] as VD,
  GULF_VOYAGER:      [26.0070, -80.0640, 340, 12.0, 'PORT EVERGLADES', 'HOUSTON'] as VD,
  HARBOR_KING:       [26.0945, -80.0935,  80,  6.5, 'PORT EVERGLADES', 'PORT EVERGLADES'] as VD,
  MISS_CARLA:        [26.0835, -80.0955, 260,  5.0, 'PORT EVERGLADES', 'PORT EVERGLADES'] as VD,
  EVERGLADES_PILOT:  [26.0906, -80.0880, 270,  9.0, 'PILOT STATION', 'PORT EVERGLADES'] as VD,
};

type AD = [number, number, number, number, number]; // lat, lon, alt, hdg, spd

const APOS = {
  AAL1234: [26.09, -80.060, 3200, 272, 160] as AD,
  DAL567:  [26.14, -80.000, 5800, 265, 185] as AD,
  UAL890:  [26.18, -79.950, 8100, 258, 210] as AD,
  SWA2233: [26.06, -80.020, 2800, 280, 145] as AD,
  JBU445:  [26.22, -79.920, 6400, 262, 195] as AD,
  AAL980:  [26.12, -79.880, 9200, 255, 225] as AD,
};

// ─── Snapshot builders ───────────────────────────────────────────────────────

function vessel(id: string, name: string, type: SimVessel['vessel_type'], pos: VD, tsMs: number): SimVessel {
  return makeVessel(id, name, type, pos[0], pos[1], pos[2], pos[3], pos[4], pos[5], tsMs);
}

function aircraft(icao24: string, callsign: string, pos: AD, tsMs: number): Aircraft {
  return makeAircraft(icao24, callsign, pos[0], pos[1], pos[2], pos[3], pos[4], tsMs);
}

function commercialFleet(tsMs: number): SimVessel[] {
  return [
    vessel('369200001', 'MAERSK HORIZON',   'cargo',  POS.MAERSK_HORIZON,   tsMs),
    vessel('369200002', 'EVER GRANITE',      'cargo',  POS.EVER_GRANITE,     tsMs),
    vessel('369200003', 'ATLANTIC TRADER',   'cargo',  POS.ATLANTIC_TRADER,  tsMs),
    vessel('369300001', 'STAR ENDEAVOR',     'tanker', POS.STAR_ENDEAVOR,    tsMs),
    vessel('369300002', 'GULF VOYAGER',      'tanker', POS.GULF_VOYAGER,     tsMs),
    vessel('369400001', 'HARBOR KING',       'tug',    POS.HARBOR_KING,      tsMs),
    vessel('369400002', 'MISS CARLA',        'tug',    POS.MISS_CARLA,       tsMs),
    vessel('369500001', 'EVERGLADES PILOT',  'pilot',  POS.EVERGLADES_PILOT, tsMs),
  ];
}

function aircraftFew(tsMs: number): Aircraft[] {
  return [
    aircraft('a1b2c3', 'AAL1234', APOS.AAL1234, tsMs),
    aircraft('b2c3d4', 'DAL567',  APOS.DAL567,  tsMs),
    aircraft('c3d4e5', 'UAL890',  APOS.UAL890,  tsMs),
  ];
}

function aircraftDense(tsMs: number): Aircraft[] {
  return [
    aircraft('a1b2c3', 'AAL1234', APOS.AAL1234, tsMs),
    aircraft('b2c3d4', 'DAL567',  APOS.DAL567,  tsMs),
    aircraft('c3d4e5', 'UAL890',  APOS.UAL890,  tsMs),
    aircraft('d4e5f6', 'SWA2233', APOS.SWA2233, tsMs),
    aircraft('e5f6a7', 'JBU445',  APOS.JBU445,  tsMs),
    aircraft('f6a7b8', 'AAL980',  APOS.AAL980,  tsMs),
  ];
}

// ─── Disney Dream vessel builder ─────────────────────────────────────────────

/**
 * Build a fully-enriched Disney Dream vessel for the showcase scenario.
 * Capacity and crew from published specs; voyage data are simulated examples.
 * Source: https://d23.com/a-to-z/disney-dream/
 */
function disneyDream(tsMs: number): SimVessel {
  return {
    mmsi: '338234567',
    name: 'DISNEY DREAM',
    vessel_type: 'cruise',
    ais_type_code: 35,
    call_sign: 'WDZT',
    flag: 'US',
    length_m: 340,
    // Position: mid-corridor, heading east (departing toward Nassau)
    latitude: 26.1150,
    longitude: -80.0680,
    heading_deg: 90,
    course_over_ground: 90,
    speed_over_ground: 14.0,
    nav_status: 'underway',
    position_timestamp: tsMs,
    // AIS voyage
    destination: 'NASSAU',
    origin: 'PORT EVERGLADES',
    // Enriched identity
    cruise_line: 'Disney Cruise Line',
    year_built: 2011,
    passenger_capacity: 4000,
    stateroom_count: 1250,
    crew_count: 1458,
    // Simulated voyage schedule (not verified sailings)
    departed_port: 'Fort Everglades',
    departed_time: 'Jan 2, 4:00 PM',
    next_port: 'Nassau, Bahamas',
    next_port_time: 'Jan 3, 8:00 AM',
  };
}

// ─── Scenario definitions ────────────────────────────────────────────────────

export interface Scenario {
  id: string;
  label: string;
  description: string;
  makeSnapshot(): Snapshot;
  /** If present, the Living Harbor view enters parade mode instead of snapshot mode. */
  makeParade?(): CruiseParade;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'disney-dream',
    label: 'Disney Dream',
    description: 'Disney Dream departing Port Everglades for Nassau. Showcases the approved sprite and information bar.',
    makeSnapshot() {
      const now = Date.now();
      return {
        snapshot_at: now,
        vessels: [
          disneyDream(now),
          ...commercialFleet(now).slice(0, 3),
        ],
        aircraft: aircraftFew(now).slice(0, 1),
      };
    },
  },
  {
    id: 'empty',
    label: 'Empty Harbor',
    description: 'No cruise ships visible — ocean scene only. Full commercial fleet and aircraft in Harbor & Air.',
    makeSnapshot() {
      const now = Date.now();
      return {
        snapshot_at: now,
        vessels: commercialFleet(now),
        aircraft: aircraftFew(now),
      };
    },
  },
  {
    id: 'single-arrival',
    label: 'Single Arrival',
    description: 'OCEAN MAJESTY approaching Port Everglades from the east.',
    makeSnapshot() {
      const now = Date.now();
      return {
        snapshot_at: now,
        vessels: [
          vessel('369100001', 'OCEAN MAJESTY', 'cruise', POS.OCEAN_MAJESTY_ARRIVING, now),
          ...commercialFleet(now).slice(0, 4),
        ],
        aircraft: aircraftFew(now).slice(0, 2),
      };
    },
  },
  {
    id: 'multi-cruise',
    label: 'Multi Cruise',
    description: 'OCEAN MAJESTY arriving, CARIBBEAN STAR departing. Full commercial fleet.',
    makeSnapshot() {
      const now = Date.now();
      return {
        snapshot_at: now,
        vessels: [
          vessel('369100001', 'OCEAN MAJESTY',   'cruise', POS.OCEAN_MAJESTY_ARRIVING,   now),
          vessel('369100002', 'CARIBBEAN STAR',  'cruise', POS.CARIBBEAN_STAR_DEPARTING, now),
          ...commercialFleet(now),
        ],
        aircraft: aircraftFew(now),
      };
    },
  },
  {
    id: 'air-traffic',
    label: 'Air Traffic',
    description: 'Dense FLL approach traffic. No cruise ships in Living Harbor.',
    makeSnapshot() {
      const now = Date.now();
      return {
        snapshot_at: now,
        vessels: commercialFleet(now),
        aircraft: aircraftDense(now),
      };
    },
  },
  {
    id: 'stale',
    label: 'Stale Data',
    description: 'Three vessels with 9-minute-old positions (past the 5-minute dead-reckoning cap).',
    makeSnapshot() {
      const now = Date.now();
      const stale = now - 9 * 60 * 1000;
      return {
        snapshot_at: now,
        vessels: [
          { ...disneyDream(stale), longitude: -80.0500 }, // shifted slightly east
          vessel('369200001', 'MAERSK HORIZON', 'cargo',  POS.MAERSK_HORIZON,          stale),
          vessel('369200002', 'EVER GRANITE',   'cargo',  POS.EVER_GRANITE,            stale),
          vessel('369400001', 'HARBOR KING',    'tug',    POS.HARBOR_KING,             now),
          vessel('369500001', 'EVERGLADES PILOT','pilot', POS.EVERGLADES_PILOT,        now),
        ],
        aircraft: aircraftFew(now).slice(0, 2),
      };
    },
  },
  {
    id: 'all',
    label: 'Full Fleet',
    description: 'All vessels and aircraft, all positions fresh.',
    makeSnapshot() {
      const now = Date.now();
      return {
        snapshot_at: now,
        vessels: [
          vessel('369100001', 'OCEAN MAJESTY',  'cruise', POS.OCEAN_MAJESTY_FULL,  now),
          vessel('369100002', 'CARIBBEAN STAR', 'cruise', POS.CARIBBEAN_STAR_FULL, now),
          ...commercialFleet(now),
        ],
        aircraft: aircraftDense(now),
      };
    },
  },
// parade appended below
];

// ─── Cruise Parade ships ──────────────────────────────────────────────────────

/**
 * Six ships spanning four cruise lines and six artwork classes.
 * Each carries fully-enriched identity and simulated voyage data.
 * Positions are computed dynamically by CruiseParade — not set here.
 */
const PARADE_SHIPS: ParadeShipSpec[] = [
  {
    mmsi: '338234567', name: 'DISNEY DREAM',
    vessel_type: 'cruise', ais_type_code: 35, call_sign: 'WDZT', flag: 'US',
    length_m: 340, nav_status: 'underway',
    heading_deg: 90, course_over_ground: 90, speed_over_ground: 14.0,
    destination: 'NASSAU', origin: 'PORT EVERGLADES',
    imo: '9434254', cruise_line: 'Disney Cruise Line', year_built: 2011,
    passenger_capacity: 2500, stateroom_count: 1250, crew_count: 1458,
    departed_port: 'Fort Everglades', departed_time: 'Jan 2, 4:00 PM',
    next_port: 'Nassau, Bahamas', next_port_time: 'Jan 3, 8:00 AM',
    nominalLat: 26.115, speedKn: 14.0, direction: 'outbound',
  },
  {
    mmsi: '249303000', name: 'CELEBRITY EDGE',
    vessel_type: 'cruise', ais_type_code: 35, call_sign: null, flag: 'MT',
    length_m: 306, nav_status: 'underway',
    heading_deg: 90, course_over_ground: 90, speed_over_ground: 21.0,
    destination: 'SAN JUAN', origin: 'PORT EVERGLADES',
    imo: '9776107', cruise_line: 'Celebrity Cruises', year_built: 2018,
    passenger_capacity: 2910, stateroom_count: 1467, crew_count: 1320,
    departed_port: 'Fort Everglades', departed_time: 'Jan 2, 4:30 PM',
    next_port: 'San Juan, PR', next_port_time: 'Jan 3, 2:00 PM',
    nominalLat: 26.118, speedKn: 21.0, direction: 'outbound',
  },
  {
    mmsi: '311040600', name: 'WONDER OF THE SEAS',
    vessel_type: 'cruise', ais_type_code: 35, call_sign: null, flag: 'BS',
    length_m: 362, nav_status: 'underway',
    heading_deg: 90, course_over_ground: 90, speed_over_ground: 22.0,
    destination: 'COCOCAY', origin: 'PORT EVERGLADES',
    imo: '9838905', cruise_line: 'Royal Caribbean International', year_built: 2022,
    passenger_capacity: 5734, stateroom_count: 2867, crew_count: 2300,
    departed_port: 'Fort Everglades', departed_time: 'Jan 2, 5:00 PM',
    next_port: 'CocoCay, Bahamas', next_port_time: 'Jan 3, 9:00 AM',
    nominalLat: 26.112, speedKn: 22.0, direction: 'outbound',
  },
  {
    mmsi: '244820480', name: 'NIEUW STATENDAM',
    vessel_type: 'cruise', ais_type_code: 35, call_sign: null, flag: 'NL',
    length_m: 297, nav_status: 'underway',
    heading_deg: 90, course_over_ground: 90, speed_over_ground: 19.0,
    destination: 'HALF MOON CAY', origin: 'PORT EVERGLADES',
    imo: '9778255', cruise_line: 'Holland America Line', year_built: 2018,
    passenger_capacity: 2666, stateroom_count: 1357, crew_count: 1072,
    departed_port: 'Fort Everglades', departed_time: 'Jan 2, 5:30 PM',
    next_port: 'Half Moon Cay', next_port_time: 'Jan 3, 10:00 AM',
    nominalLat: 26.120, speedKn: 19.0, direction: 'outbound',
  },
  {
    mmsi: '311020900', name: 'DISCOVERY PRINCESS',
    vessel_type: 'cruise', ais_type_code: 35, call_sign: null, flag: 'BS',
    length_m: 330, nav_status: 'underway',
    heading_deg: 90, course_over_ground: 90, speed_over_ground: 22.0,
    destination: 'PRINCESS CAYS', origin: 'PORT EVERGLADES',
    imo: '9849162', cruise_line: 'Princess Cruises', year_built: 2022,
    passenger_capacity: 3660, stateroom_count: 1830, crew_count: 1346,
    departed_port: 'Fort Everglades', departed_time: 'Jan 2, 6:00 PM',
    next_port: 'Princess Cays', next_port_time: 'Jan 3, 11:00 AM',
    nominalLat: 26.113, speedKn: 22.0, direction: 'outbound',
  },
  {
    mmsi: '311040700', name: 'NAVIGATOR OF THE SEAS',
    vessel_type: 'cruise', ais_type_code: 35, call_sign: null, flag: 'BS',
    length_m: 311, nav_status: 'underway',
    heading_deg: 90, course_over_ground: 90, speed_over_ground: 19.0,
    destination: 'COZUMEL', origin: 'PORT EVERGLADES',
    imo: '9227508', cruise_line: 'Royal Caribbean International', year_built: 2002,
    passenger_capacity: 3807, stateroom_count: 1557, crew_count: 1213,
    departed_port: 'Fort Everglades', departed_time: 'Jan 2, 6:30 PM',
    next_port: 'Cozumel, Mexico', next_port_time: 'Jan 4, 8:00 AM',
    nominalLat: 26.117, speedKn: 19.0, direction: 'outbound',
  },
];

/** Build a fresh CruiseParade starting at now. */
function makeParade(): CruiseParade {
  return new CruiseParade(PARADE_SHIPS, Date.now());
}

/** Snapshot for Harbor & Air during the parade — commercial fleet only. */
function makeParadeSnapshot(): Snapshot {
  const now = Date.now();
  return {
    snapshot_at: now,
    vessels: commercialFleet(now),
    aircraft: aircraftFew(now),
  };
}

SCENARIOS.push({
  id: 'parade',
  label: 'Cruise Parade',
  description: 'Accelerated afternoon departures — six cruise lines, six ship classes. Loops continuously.',
  makeSnapshot: makeParadeSnapshot,
  makeParade,
});

export const DEFAULT_SCENARIO_INDEX = 0; // Disney Dream
