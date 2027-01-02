/**
 * Registry lookup functions.
 *
 * Lookup order for vessel matching:
 *   1. MMSI (exact match — most reliable for live AIS data)
 *   2. IMO  (exact match — reliable but not always in AIS stream)
 *   3. Normalized name (uppercase, leading/trailing whitespace stripped)
 */

import { SHIP_REGISTRY, ShipRecord, ArtworkClass } from './ships.js';

// ─── Index tables (built once) ────────────────────────────────────────────────

const byMmsi = new Map<string, ShipRecord>();
const byImo  = new Map<string, ShipRecord>();
const byName = new Map<string, ShipRecord>();

for (const ship of SHIP_REGISTRY) {
  if (ship.mmsi) byMmsi.set(ship.mmsi, ship);
  if (ship.imo)  byImo.set(ship.imo, ship);
  // Primary name + all aliases
  for (const alias of [ship.name, ...ship.aliases]) {
    byName.set(normalizeVesselName(alias), ship);
  }
}

function normalizeVesselName(name: string): string {
  return name.trim().toUpperCase().replace(/\s+/g, ' ');
}

// ─── Public lookups ───────────────────────────────────────────────────────────

export function lookupByMmsi(mmsi: string): ShipRecord | null {
  return byMmsi.get(mmsi) ?? null;
}

export function lookupByImo(imo: string): ShipRecord | null {
  return byImo.get(imo) ?? null;
}

export function lookupByName(name: string): ShipRecord | null {
  return byName.get(normalizeVesselName(name)) ?? null;
}

/**
 * Best-effort lookup: tries MMSI, then name.
 * Returns null if no registry entry is found.
 */
export function lookupVessel(mmsi: string, name: string): ShipRecord | null {
  return lookupByMmsi(mmsi) ?? lookupByName(name);
}

/**
 * Resolve an artwork class for a vessel.
 * Returns the registry artwork class if found, otherwise heuristic from
 * cruise_line / name, otherwise 'generic'.
 */
export function resolveArtworkClass(
  mmsi: string,
  name: string,
  cruiseLine?: string,
): ArtworkClass {
  const record = lookupVessel(mmsi, name);
  if (record) return record.artwork_class;

  // Heuristic for vessels not in the registry (e.g. newly-launched ships)
  const lname = name.toLowerCase();
  const lline = (cruiseLine ?? '').toLowerCase();

  if (lname.includes('disney') || lline.includes('disney'))         return 'disney-dream';
  if (lname.includes('wish') || lname.includes('treasure'))         return 'disney-wish';
  if (lname.includes('celebrity') || lline.includes('celebrity'))   return 'celebrity-edge';
  if (lname.includes('icon'))                                        return 'royal-caribbean-icon';
  if (lname.includes('oasis') || lname.includes('harmony') ||
      lname.includes('allure') || lname.includes('wonder') ||
      lname.includes('symphony'))                                    return 'royal-caribbean-oasis';
  if (lline.includes('royal') || lline.includes('caribbean'))       return 'royal-caribbean-voyager';
  if (lname.includes('princess') || lline.includes('princess'))     return 'princess-grand';
  if (lname.includes('nieuw') || lname.includes('koningsdam') ||
      lname.includes('dam') || lline.includes('holland'))           return 'holland-america-pinnacle';

  return 'generic';
}

export { SHIP_REGISTRY };
export type { ShipRecord, ArtworkClass };
