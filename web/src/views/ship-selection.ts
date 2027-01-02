/**
 * Cruise ship selection logic for the Living Harbor view.
 *
 * Only one cruise ship is displayed at a time. The currently displayed ship
 * is retained as long as it remains within the viewing zone. A new ship is
 * selected only when the current one leaves or no ship was selected.
 *
 * This module is a pure function — no side effects, no DOM — so it can be
 * tested independently of rendering.
 */

import { SimVessel } from '../types.js';
import { LIVING_HARBOR } from '../config.js';

export interface SelectionResult {
  ship: SimVessel | null;
  newMmsi: string | null;
}

/**
 * Select the one cruise ship to display in the Living Harbor view.
 *
 * @param vessels   All vessels in the current snapshot.
 * @param currentMmsi  The MMSI of the currently displayed ship, or null.
 * @returns The selected ship and its MMSI, or null if none qualifies.
 */
export function selectDisplayShip(
  vessels: SimVessel[],
  currentMmsi: string | null,
): SelectionResult {
  const { minLat, maxLat, minLon, maxLon } = LIVING_HARBOR.VIEWING_ZONE;

  const candidates = vessels.filter(
    v =>
      v.vessel_type === 'cruise' &&
      v.latitude  >= minLat && v.latitude  <= maxLat &&
      v.longitude >= minLon && v.longitude <= maxLon,
  );

  if (candidates.length === 0) return { ship: null, newMmsi: null };

  // Retain the current ship if it is still in the zone
  if (currentMmsi !== null) {
    const current = candidates.find(v => v.mmsi === currentMmsi);
    if (current !== undefined) return { ship: current, newMmsi: currentMmsi };
  }

  // Prefer outbound ships (generally eastward: COG in [0, 180])
  const outbound = candidates.filter(
    v => v.course_over_ground !== null &&
         v.course_over_ground >= 0 && v.course_over_ground <= 180,
  );
  const preferred = outbound.length > 0 ? outbound[0] : candidates[0];
  return { ship: preferred, newMmsi: preferred.mmsi };
}
