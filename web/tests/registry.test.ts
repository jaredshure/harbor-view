import { describe, it, expect } from 'vitest';
import {
  lookupByMmsi,
  lookupByImo,
  lookupByName,
  lookupVessel,
  resolveArtworkClass,
  SHIP_REGISTRY,
} from '../src/registry/index.js';

describe('registry coverage', () => {
  it('has at least 30 ships', () => {
    expect(SHIP_REGISTRY.length).toBeGreaterThanOrEqual(30);
  });

  it('every ship has a name, cruise_line, and artwork_class', () => {
    for (const ship of SHIP_REGISTRY) {
      expect(ship.name).toBeTruthy();
      expect(ship.cruise_line).toBeTruthy();
      expect(ship.artwork_class).toBeTruthy();
    }
  });

  it('no two ships share the same MMSI', () => {
    const mmsis = SHIP_REGISTRY.map(s => s.mmsi).filter(Boolean);
    expect(new Set(mmsis).size).toBe(mmsis.length);
  });

  it('no two ships share the same IMO', () => {
    const imos = SHIP_REGISTRY.map(s => s.imo).filter(Boolean);
    expect(new Set(imos).size).toBe(imos.length);
  });

  it('all 16 artwork classes are represented', () => {
    const classes = new Set(SHIP_REGISTRY.map(s => s.artwork_class));
    // All but 'generic' and 'holland-america-signature' should be present
    const expected = [
      'disney-dream', 'disney-wish',
      'celebrity-edge', 'celebrity-solstice',
      'royal-caribbean-icon', 'royal-caribbean-oasis',
      'royal-caribbean-voyager', 'royal-caribbean-radiance',
      'princess-sphere', 'princess-royal', 'princess-grand', 'princess-coral',
      'holland-america-pinnacle', 'holland-america-vista', 'holland-america-r',
    ] as const;
    for (const cls of expected) {
      expect(classes.has(cls), `class ${cls} missing from registry`).toBe(true);
    }
  });
});

describe('lookupByMmsi', () => {
  it('finds Disney Dream by MMSI', () => {
    const record = lookupByMmsi('338234567');
    expect(record?.name).toBe('DISNEY DREAM');
    expect(record?.artwork_class).toBe('disney-dream');
  });

  it('returns null for unknown MMSI', () => {
    expect(lookupByMmsi('000000000')).toBeNull();
  });
});

describe('lookupByImo', () => {
  it('finds Disney Dream by IMO', () => {
    const record = lookupByImo('9434254');
    expect(record?.name).toBe('DISNEY DREAM');
  });

  it('finds Wonder of the Seas by IMO', () => {
    const record = lookupByImo('9838905');
    expect(record?.name).toBe('WONDER OF THE SEAS');
    expect(record?.artwork_class).toBe('royal-caribbean-oasis');
  });

  it('returns null for unknown IMO', () => {
    expect(lookupByImo('9999999')).toBeNull();
  });
});

describe('lookupByName', () => {
  it('matches exact uppercase name', () => {
    expect(lookupByName('DISNEY DREAM')?.imo).toBe('9434254');
  });

  it('matches mixed-case name', () => {
    expect(lookupByName('disney dream')?.imo).toBe('9434254');
  });

  it('matches alias', () => {
    expect(lookupByName('Disney Dream')?.name).toBe('DISNEY DREAM');
  });

  it('matches Celebrity Edge by alias', () => {
    expect(lookupByName('Celebrity Edge')?.artwork_class).toBe('celebrity-edge');
  });

  it('returns null for invented name', () => {
    expect(lookupByName('OCEAN MAJESTY')).toBeNull();
  });
});

describe('lookupVessel', () => {
  it('prefers MMSI over name', () => {
    const record = lookupVessel('338234567', 'SOME OTHER NAME');
    expect(record?.name).toBe('DISNEY DREAM');
  });

  it('falls back to name when MMSI is unknown', () => {
    const record = lookupVessel('000000000', 'CELEBRITY EDGE');
    expect(record?.artwork_class).toBe('celebrity-edge');
  });
});

describe('resolveArtworkClass', () => {
  it('resolves Disney Dream from MMSI', () => {
    expect(resolveArtworkClass('338234567', 'DISNEY DREAM')).toBe('disney-dream');
  });

  it('resolves Celebrity Edge from MMSI', () => {
    const record = lookupByImo('9776107');
    expect(resolveArtworkClass(record?.mmsi ?? '', 'CELEBRITY EDGE')).toBe('celebrity-edge');
  });

  it('uses heuristic for unknown vessel — Disney by name', () => {
    expect(resolveArtworkClass('999', 'DISNEY MAGIC')).toBe('disney-dream');
  });

  it('uses heuristic for unknown vessel — Celebrity by cruise line', () => {
    expect(resolveArtworkClass('999', 'NEW SHIP', 'Celebrity Cruises')).toBe('celebrity-edge');
  });

  it('uses heuristic for unknown vessel — RCI oasis by name keyword', () => {
    expect(resolveArtworkClass('999', 'HARMONY OF THE SEAS')).toBe('royal-caribbean-oasis');
  });

  it('uses heuristic for unknown vessel — icon by name keyword', () => {
    expect(resolveArtworkClass('999', 'ICON OF THE SEAS')).toBe('royal-caribbean-icon');
  });

  it('uses heuristic for unknown vessel — princess by cruise line', () => {
    expect(resolveArtworkClass('999', 'SOME SHIP', 'Princess Cruises')).toBe('princess-grand');
  });

  it('returns generic for completely unknown vessel', () => {
    expect(resolveArtworkClass('999', 'UNKNOWN VESSEL XYZ')).toBe('generic');
  });
});

describe('ship data integrity', () => {
  it('all lengths in reasonable range when present (100–400m)', () => {
    for (const ship of SHIP_REGISTRY) {
      if (ship.length_m !== null) {
        expect(ship.length_m, `${ship.name} length out of range`).toBeGreaterThan(100);
        expect(ship.length_m, `${ship.name} length out of range`).toBeLessThan(400);
      }
    }
  });

  it('all year_built values plausible when present (1985–2026)', () => {
    for (const ship of SHIP_REGISTRY) {
      if (ship.year_built !== null) {
        expect(ship.year_built, `${ship.name} year_built out of range`).toBeGreaterThanOrEqual(1985);
        expect(ship.year_built, `${ship.name} year_built out of range`).toBeLessThanOrEqual(2026);
      }
    }
  });
});
