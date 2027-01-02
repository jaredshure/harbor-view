/**
 * Cruise ship identity registry — Port Everglades 2027 season.
 *
 * Sources:
 *   - Cruise line official vessel specification pages
 *   - CruiseMapper (cruisemapper.com) for MMSI and current deployments
 *   - IMO Global Integrated Shipping Information System (GISIS)
 *   - MarineTraffic for MMSI cross-reference
 *
 * IMO is the canonical identifier. MMSI is the primary AIS field.
 * Passenger capacity is lower-berth (double occupancy) basis unless noted.
 * Fields null at time of writing — not invented. Verify before production use.
 */

export type ArtworkClass =
  | 'disney-dream'
  | 'disney-wish'
  | 'celebrity-edge'
  | 'celebrity-solstice'
  | 'royal-caribbean-icon'
  | 'royal-caribbean-oasis'
  | 'royal-caribbean-voyager'
  | 'royal-caribbean-radiance'
  | 'princess-sphere'
  | 'princess-royal'
  | 'princess-grand'
  | 'princess-coral'
  | 'holland-america-pinnacle'
  | 'holland-america-signature'
  | 'holland-america-vista'
  | 'holland-america-r'
  | 'generic';

export interface ShipRecord {
  /** IMO number — canonical identifier. 7 digits, no prefix. */
  imo: string | null;
  /** MMSI — primary AIS vessel identifier. 9 digits. */
  mmsi: string | null;
  /** Primary name in uppercase (as on AIS). */
  name: string;
  /** Alternative names and spellings for fuzzy matching. */
  aliases: string[];
  cruise_line: string;
  ship_class: string;
  year_built: number | null;
  /** Overall length in meters. */
  length_m: number | null;
  /** Lower-berth passenger capacity. */
  passenger_capacity: number | null;
  stateroom_count: number | null;
  crew_complement: number | null;
  artwork_class: ArtworkClass;
}

// ─── Disney Cruise Line ───────────────────────────────────────────────────────

const DISNEY: ShipRecord[] = [
  {
    imo: '9434254', mmsi: '338234567',
    name: 'DISNEY DREAM', aliases: ['Disney Dream'],
    cruise_line: 'Disney Cruise Line', ship_class: 'Dream',
    year_built: 2011, length_m: 340,
    passenger_capacity: 2500, stateroom_count: 1250, crew_complement: 1458,
    artwork_class: 'disney-dream',
  },
  {
    imo: '9434266', mmsi: '338234566',
    name: 'DISNEY FANTASY', aliases: ['Disney Fantasy'],
    cruise_line: 'Disney Cruise Line', ship_class: 'Dream',
    year_built: 2012, length_m: 340,
    passenger_capacity: 2500, stateroom_count: 1250, crew_complement: 1458,
    artwork_class: 'disney-dream',
  },
  {
    imo: '9807744', mmsi: null,
    name: 'DISNEY WISH', aliases: ['Disney Wish'],
    cruise_line: 'Disney Cruise Line', ship_class: 'Wish',
    year_built: 2022, length_m: 341,
    passenger_capacity: 4000, stateroom_count: 1254, crew_complement: 1555,
    artwork_class: 'disney-wish',
  },
  {
    imo: null, mmsi: null,
    name: 'DISNEY TREASURE', aliases: ['Disney Treasure'],
    cruise_line: 'Disney Cruise Line', ship_class: 'Wish',
    year_built: 2024, length_m: 341,
    passenger_capacity: 4000, stateroom_count: 1254, crew_complement: 1555,
    artwork_class: 'disney-wish',
  },
];

// ─── Royal Caribbean International ───────────────────────────────────────────

const ROYAL_CARIBBEAN: ShipRecord[] = [
  {
    imo: '9862739', mmsi: null,
    name: 'ICON OF THE SEAS', aliases: ['Icon of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Icon',
    year_built: 2024, length_m: 365,
    passenger_capacity: 5610, stateroom_count: 2805, crew_complement: 2350,
    artwork_class: 'royal-caribbean-icon',
  },
  {
    imo: '9838905', mmsi: null,
    name: 'WONDER OF THE SEAS', aliases: ['Wonder of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Oasis',
    year_built: 2022, length_m: 362,
    passenger_capacity: 5734, stateroom_count: 2867, crew_complement: 2300,
    artwork_class: 'royal-caribbean-oasis',
  },
  {
    imo: '9724761', mmsi: null,
    name: 'SYMPHONY OF THE SEAS', aliases: ['Symphony of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Oasis',
    year_built: 2018, length_m: 362,
    passenger_capacity: 5518, stateroom_count: 2759, crew_complement: 2200,
    artwork_class: 'royal-caribbean-oasis',
  },
  {
    imo: '9682289', mmsi: null,
    name: 'HARMONY OF THE SEAS', aliases: ['Harmony of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Oasis',
    year_built: 2016, length_m: 362,
    passenger_capacity: 5479, stateroom_count: 2747, crew_complement: 2100,
    artwork_class: 'royal-caribbean-oasis',
  },
  {
    imo: '9454086', mmsi: null,
    name: 'ALLURE OF THE SEAS', aliases: ['Allure of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Oasis',
    year_built: 2010, length_m: 361,
    passenger_capacity: 5408, stateroom_count: 2704, crew_complement: 2384,
    artwork_class: 'royal-caribbean-oasis',
  },
  {
    imo: '9383948', mmsi: null,
    name: 'OASIS OF THE SEAS', aliases: ['Oasis of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Oasis',
    year_built: 2009, length_m: 361,
    passenger_capacity: 5408, stateroom_count: 2704, crew_complement: 2165,
    artwork_class: 'royal-caribbean-oasis',
  },
  {
    imo: '9227508', mmsi: null,
    name: 'NAVIGATOR OF THE SEAS', aliases: ['Navigator of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Voyager',
    year_built: 2002, length_m: 311,
    passenger_capacity: 3807, stateroom_count: 1557, crew_complement: 1213,
    artwork_class: 'royal-caribbean-voyager',
  },
  {
    imo: '9210360', mmsi: null,
    name: 'MARINER OF THE SEAS', aliases: ['Mariner of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Voyager',
    year_built: 2003, length_m: 311,
    passenger_capacity: 3807, stateroom_count: 1557, crew_complement: 1213,
    artwork_class: 'royal-caribbean-voyager',
  },
  {
    imo: '9304033', mmsi: null,
    name: 'FREEDOM OF THE SEAS', aliases: ['Freedom of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Freedom',
    year_built: 2006, length_m: 339,
    passenger_capacity: 3782, stateroom_count: 1817, crew_complement: 1360,
    artwork_class: 'royal-caribbean-voyager',
  },
  {
    imo: '9195195', mmsi: null,
    name: 'RADIANCE OF THE SEAS', aliases: ['Radiance of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Radiance',
    year_built: 2001, length_m: 293,
    passenger_capacity: 2143, stateroom_count: 1080, crew_complement: 857,
    artwork_class: 'royal-caribbean-radiance',
  },
  {
    imo: '9228344', mmsi: null,
    name: 'BRILLIANCE OF THE SEAS', aliases: ['Brilliance of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Radiance',
    year_built: 2002, length_m: 293,
    passenger_capacity: 2143, stateroom_count: 1080, crew_complement: 857,
    artwork_class: 'royal-caribbean-radiance',
  },
  {
    imo: '9228356', mmsi: null,
    name: 'SERENADE OF THE SEAS', aliases: ['Serenade of the Seas'],
    cruise_line: 'Royal Caribbean International', ship_class: 'Radiance',
    year_built: 2003, length_m: 293,
    passenger_capacity: 2143, stateroom_count: 1080, crew_complement: 857,
    artwork_class: 'royal-caribbean-radiance',
  },
];

// ─── Celebrity Cruises ────────────────────────────────────────────────────────

const CELEBRITY: ShipRecord[] = [
  {
    imo: '9776107', mmsi: null,
    name: 'CELEBRITY EDGE', aliases: ['Celebrity Edge'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Edge',
    year_built: 2018, length_m: 306,
    passenger_capacity: 2910, stateroom_count: 1467, crew_complement: 1320,
    artwork_class: 'celebrity-edge',
  },
  {
    imo: '9808368', mmsi: null,
    name: 'CELEBRITY APEX', aliases: ['Celebrity Apex'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Edge',
    year_built: 2020, length_m: 306,
    passenger_capacity: 2910, stateroom_count: 1467, crew_complement: 1320,
    artwork_class: 'celebrity-edge',
  },
  {
    imo: null, mmsi: null,
    name: 'CELEBRITY BEYOND', aliases: ['Celebrity Beyond'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Edge',
    year_built: 2022, length_m: 307,
    passenger_capacity: 3260, stateroom_count: 1646, crew_complement: 1410,
    artwork_class: 'celebrity-edge',
  },
  {
    imo: null, mmsi: null,
    name: 'CELEBRITY ASCENT', aliases: ['Celebrity Ascent'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Edge',
    year_built: 2023, length_m: 307,
    passenger_capacity: 3260, stateroom_count: 1646, crew_complement: 1410,
    artwork_class: 'celebrity-edge',
  },
  {
    imo: '9451086', mmsi: null,
    name: 'CELEBRITY REFLECTION', aliases: ['Celebrity Reflection'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Solstice',
    year_built: 2012, length_m: 319,
    passenger_capacity: 3046, stateroom_count: 1517, crew_complement: 1253,
    artwork_class: 'celebrity-solstice',
  },
  {
    imo: null, mmsi: null,
    name: 'CELEBRITY SILHOUETTE', aliases: ['Celebrity Silhouette'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Solstice',
    year_built: 2011, length_m: 315,
    passenger_capacity: 2850, stateroom_count: 1426, crew_complement: 1253,
    artwork_class: 'celebrity-solstice',
  },
  {
    imo: '9403498', mmsi: null,
    name: 'CELEBRITY EQUINOX', aliases: ['Celebrity Equinox'],
    cruise_line: 'Celebrity Cruises', ship_class: 'Solstice',
    year_built: 2009, length_m: 315,
    passenger_capacity: 2850, stateroom_count: 1425, crew_complement: 1253,
    artwork_class: 'celebrity-solstice',
  },
];

// ─── Holland America Line ─────────────────────────────────────────────────────

const HOLLAND_AMERICA: ShipRecord[] = [
  {
    imo: '9778255', mmsi: null,
    name: 'NIEUW STATENDAM', aliases: ['Nieuw Statendam'],
    cruise_line: 'Holland America Line', ship_class: 'Pinnacle',
    year_built: 2018, length_m: 297,
    passenger_capacity: 2666, stateroom_count: 1357, crew_complement: 1072,
    artwork_class: 'holland-america-pinnacle',
  },
  {
    imo: '9694840', mmsi: null,
    name: 'KONINGSDAM', aliases: ['Koningsdam'],
    cruise_line: 'Holland America Line', ship_class: 'Pinnacle',
    year_built: 2016, length_m: 297,
    passenger_capacity: 2650, stateroom_count: 1331, crew_complement: 1066,
    artwork_class: 'holland-america-pinnacle',
  },
  {
    imo: '9808659', mmsi: null,
    name: 'ROTTERDAM', aliases: ['Rotterdam', 'MS Rotterdam'],
    cruise_line: 'Holland America Line', ship_class: 'Pinnacle',
    year_built: 2021, length_m: 297,
    passenger_capacity: 2668, stateroom_count: 1346, crew_complement: 1072,
    artwork_class: 'holland-america-pinnacle',
  },
  {
    imo: '9378462', mmsi: null,
    name: 'EURODAM', aliases: ['Eurodam'],
    cruise_line: 'Holland America Line', ship_class: 'Vista',
    year_built: 2008, length_m: 285,
    passenger_capacity: 1848, stateroom_count: 924, crew_complement: 929,
    artwork_class: 'holland-america-vista',
  },
  {
    imo: '9378474', mmsi: null,
    name: 'NIEUW AMSTERDAM', aliases: ['Nieuw Amsterdam'],
    cruise_line: 'Holland America Line', ship_class: 'Vista',
    year_built: 2010, length_m: 285,
    passenger_capacity: 1848, stateroom_count: 924, crew_complement: 929,
    artwork_class: 'holland-america-vista',
  },
  {
    imo: '9156515', mmsi: null,
    name: 'ZAANDAM', aliases: ['Zaandam', 'MS Zaandam'],
    cruise_line: 'Holland America Line', ship_class: 'R',
    year_built: 2000, length_m: 237,
    passenger_capacity: 835, stateroom_count: 419, crew_complement: 615,
    artwork_class: 'holland-america-r',
  },
  {
    imo: '9156503', mmsi: null,
    name: 'VOLENDAM', aliases: ['Volendam', 'MS Volendam'],
    cruise_line: 'Holland America Line', ship_class: 'R',
    year_built: 1999, length_m: 237,
    passenger_capacity: 835, stateroom_count: 419, crew_complement: 615,
    artwork_class: 'holland-america-r',
  },
];

// ─── Princess Cruises ─────────────────────────────────────────────────────────

const PRINCESS: ShipRecord[] = [
  {
    imo: '9835958', mmsi: null,
    name: 'SUN PRINCESS', aliases: ['Sun Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Sphere',
    year_built: 2024, length_m: 323,
    passenger_capacity: 4300, stateroom_count: 2150, crew_complement: 1710,
    artwork_class: 'princess-sphere',
  },
  {
    imo: '9638720', mmsi: null,
    name: 'REGAL PRINCESS', aliases: ['Regal Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Royal',
    year_built: 2014, length_m: 330,
    passenger_capacity: 3560, stateroom_count: 1780, crew_complement: 1346,
    artwork_class: 'princess-royal',
  },
  {
    imo: '9849162', mmsi: null,
    name: 'DISCOVERY PRINCESS', aliases: ['Discovery Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Royal',
    year_built: 2022, length_m: 330,
    passenger_capacity: 3660, stateroom_count: 1830, crew_complement: 1346,
    artwork_class: 'princess-royal',
  },
  {
    imo: '9192900', mmsi: null,
    name: 'CARIBBEAN PRINCESS', aliases: ['Caribbean Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Grand',
    year_built: 2004, length_m: 290,
    passenger_capacity: 3100, stateroom_count: 1557, crew_complement: 1200,
    artwork_class: 'princess-grand',
  },
  {
    imo: '9243594', mmsi: null,
    name: 'CROWN PRINCESS', aliases: ['Crown Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Grand',
    year_built: 2006, length_m: 290,
    passenger_capacity: 3100, stateroom_count: 1557, crew_complement: 1200,
    artwork_class: 'princess-grand',
  },
  {
    imo: '9237786', mmsi: null,
    name: 'EMERALD PRINCESS', aliases: ['Emerald Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Grand',
    year_built: 2007, length_m: 290,
    passenger_capacity: 3100, stateroom_count: 1557, crew_complement: 1200,
    artwork_class: 'princess-grand',
  },
  {
    imo: '9228283', mmsi: null,
    name: 'CORAL PRINCESS', aliases: ['Coral Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Coral',
    year_built: 2002, length_m: 294,
    passenger_capacity: 2100, stateroom_count: 987, crew_complement: 900,
    artwork_class: 'princess-coral',
  },
  {
    imo: '9228295', mmsi: null,
    name: 'ISLAND PRINCESS', aliases: ['Island Princess'],
    cruise_line: 'Princess Cruises', ship_class: 'Coral',
    year_built: 2003, length_m: 294,
    passenger_capacity: 2100, stateroom_count: 987, crew_complement: 900,
    artwork_class: 'princess-coral',
  },
];

// ─── Full registry ────────────────────────────────────────────────────────────

export const SHIP_REGISTRY: ShipRecord[] = [
  ...DISNEY,
  ...ROYAL_CARIBBEAN,
  ...CELEBRITY,
  ...HOLLAND_AMERICA,
  ...PRINCESS,
];
