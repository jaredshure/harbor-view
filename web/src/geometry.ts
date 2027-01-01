/**
 * Geographic coordinate math — TypeScript port of the Python
 * viewport.py and geometry.py modules.
 *
 * Local coordinate frame:
 *   +x  seaward (direction given by SEAWARD_BEARING_DEG = 90° east)
 *   +y  90° CCW from seaward (north for an east-facing site)
 *
 * For Fort Lauderdale (seaward bearing = 90°) this is identical to the
 * standard geographic east/north frame: +x = east, +y = north.
 */

import { GEO, CHART } from './config.js';

export const NM = 1852.0; // metres per nautical mile

const M_PER_DEG_LAT = 111_320.0;
const M_PER_DEG_LON = 111_320.0 * Math.cos((GEO.refLat * Math.PI) / 180);

/**
 * Rotate geographic (east, north) metres into the seaward local frame.
 * Port of Python `viewport.to_local_frame()`.
 */
export function toLocalFrame(
  xGeo: number,
  yGeo: number,
  bearingDeg: number,
): [number, number] {
  const b = (bearingDeg * Math.PI) / 180;
  const xLocal = xGeo * Math.sin(b) + yGeo * Math.cos(b);
  const yLocal = xGeo * -Math.cos(b) + yGeo * Math.sin(b);
  return [xLocal, yLocal];
}

/**
 * Project lat/lon (degrees) to local metres from the reference point.
 * Port of Python `geometry.to_xy()`.
 * Returns [x_local, y_local] where +x is seaward (east) and +y is north.
 */
export function toXY(lat: number, lon: number): [number, number] {
  const xGeo = (lon - GEO.refLon) * M_PER_DEG_LON;
  const yGeo = (lat - GEO.refLat) * M_PER_DEG_LAT;
  return toLocalFrame(xGeo, yGeo, GEO.seawardBearingDeg);
}

/**
 * Compute the geographic viewport bounds in local metres.
 * Port of Python `viewport.solve_viewport()`.
 * Returns [x_min, x_max, y_min, y_max].
 */
export function solveViewport(
  seawardRangeNm: number,
  panelAspect: number,
  coastFrac: number = CHART.coastFracFromLeft,
): [number, number, number, number] {
  const xMax = seawardRangeNm * NM;
  const xSpan = xMax / (1 - coastFrac);
  const xMin = -(coastFrac * xSpan);
  const ySpan = panelAspect * xSpan;
  return [xMin, xMax, -ySpan / 2, ySpan / 2];
}

/**
 * Convert a local (x, y) position in metres to canvas pixel coordinates.
 * The viewport bounds map linearly to [0, canvasWidth] and [0, canvasHeight].
 */
export function localToCanvas(
  xLocal: number,
  yLocal: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  canvasWidth: number,
  canvasHeight: number,
): [number, number] {
  const px = ((xLocal - xMin) / (xMax - xMin)) * canvasWidth;
  // y_local is north (+up in geography), but canvas y is down, so invert
  const py = ((yMax - yLocal) / (yMax - yMin)) * canvasHeight;
  return [px, py];
}

/**
 * Control points for the real Atlantic coastline from south of Port Everglades
 * through Deerfield Beach. Directly from Python geometry.py.
 * Format: [lat, lon]
 */
export const COASTLINE_CONTROL_LATLON: ReadonlyArray<[number, number]> = [
  [25.950, -80.0905],
  [25.995, -80.0960],
  [26.030, -80.1005],
  [26.060, -80.1035],
  [26.075, -80.1058],
  [26.0906, -80.1095], // Port Everglades inlet centerline
  [26.106, -80.1062],
  [26.122, -80.1035],
  [26.138, -80.1008],
  [26.160, -80.0980],
  [26.190, -80.0945],
  [26.230, -80.0900],
  [26.260, -80.0845], // Pompano Beach area
  [26.295, -80.0820], // Hillsboro Inlet vicinity
  [26.330, -80.0790],
  [26.370, -80.0755], // Deerfield Beach area
];

/**
 * Port Everglades inlet latitude — used to position the inlet gap.
 * From Python geometry.py: the control point at row 5.
 */
export const PORT_EVERGLADES_LAT = 26.0906;
