/**
 * Draws the Fort Lauderdale / Port Everglades coastline on a Canvas.
 *
 * Uses Catmull-Rom spline interpolation through the control points from
 * geometry.ts. Island width narrows to near-zero at the Port Everglades inlet
 * (~26.09°N) and widens away from it, creating a clearly visible channel gap.
 *
 * Palette: warm cream land, blue-gray ocean.
 */

import {
  COASTLINE_CONTROL_LATLON,
  PORT_EVERGLADES_LAT,
  toXY,
  localToCanvas,
  NM,
} from '../geometry.js';

const PALETTE = {
  ocean:    '#B8C8CE',
  icw:      '#C4D4DC',
  island:   '#EEE6D2',
  mainland: '#E6DCC8',
  shore:    '#8A9898',
  icwShore: '#8298A2',
  inlet:    '#9ABAC8',
} as const;

/** Catmull-Rom spline evaluation through pts, returning ~nPoints samples. */
function catmullRomSpline(
  pts: ReadonlyArray<[number, number]>,
  nPoints: number,
): Array<[number, number]> {
  if (pts.length < 2) return [...pts];
  const result: Array<[number, number]> = [];
  const segPoints = Math.ceil(nPoints / (pts.length - 1));

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    for (let j = 0; j < segPoints; j++) {
      const t = j / segPoints;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 * ((2 * p1[0]) +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 * ((2 * p1[1]) +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);

      result.push([x, y]);
    }
  }
  result.push([...pts[pts.length - 1]]);
  return result;
}

/** Island width in metres at a given local-y coordinate. */
function islandWidthAt(yLocal: number): number {
  const [, peY] = toXY(PORT_EVERGLADES_LAT, -80.1095);
  const dist = Math.abs(yLocal - peY);
  const base = 380 * (1 - Math.exp(-Math.pow(dist / 250, 1.4)));
  return Math.max(0, Math.min(380, base));
}

interface CoastlineData {
  spline: Array<[number, number]>;
  icwSpline: Array<[number, number]>;
  mainlandSpline: Array<[number, number]>;
  inletCenterY: number;
  inletHalfWidth: number;
}

function buildCoastlineData(): CoastlineData {
  const localPts: Array<[number, number]> = COASTLINE_CONTROL_LATLON.map(
    ([lat, lon]) => toXY(lat, lon),
  );

  const spline = catmullRomSpline(localPts, 600);

  const icwSpline: Array<[number, number]> = spline.map(([x, y]) => {
    return [x - islandWidthAt(y), y] as [number, number];
  });

  // Mainland ~1600m west of ocean shore
  const mainlandSpline: Array<[number, number]> = spline.map(([x, y]) => {
    return [x - 1600, y] as [number, number];
  });

  const [, peY] = toXY(PORT_EVERGLADES_LAT, -80.1095);

  return {
    spline,
    icwSpline,
    mainlandSpline,
    inletCenterY: peY,
    inletHalfWidth: 100,
  };
}

let _cached: CoastlineData | null = null;
function getCoastlineData(): CoastlineData {
  if (!_cached) _cached = buildCoastlineData();
  return _cached;
}

function toCanvasArr(
  pts: Array<[number, number]>,
  xMin: number, xMax: number, yMin: number, yMax: number,
  W: number, H: number,
): Array<[number, number]> {
  return pts.map(([x, y]) => localToCanvas(x, y, xMin, xMax, yMin, yMax, W, H));
}

/** Fill between two parallel spline segments (forward + reversed). */
function fillBetweenSplines(
  ctx: CanvasRenderingContext2D,
  left: Array<[number, number]>,
  right: Array<[number, number]>,
  fillStyle: string,
  H: number,
): void {
  if (left.length < 2 || right.length < 2) return;
  const inView = ([, py]: [number, number]) => py >= -20 && py <= H + 20;
  const lv = left.filter(inView);
  const rv = right.filter(inView);
  if (lv.length < 2 || rv.length < 2) return;
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(lv[0][0], lv[0][1]);
  for (const [px, py] of lv) ctx.lineTo(px, py);
  for (let j = rv.length - 1; j >= 0; j--) ctx.lineTo(rv[j][0], rv[j][1]);
  ctx.closePath();
  ctx.fill();
}

export function drawCoastline(
  ctx: CanvasRenderingContext2D,
  xMin: number, xMax: number, yMin: number, yMax: number,
  W: number, H: number,
): void {
  const { spline, icwSpline, mainlandSpline, inletCenterY, inletHalfWidth } =
    getCoastlineData();

  const oCanvas = toCanvasArr(spline, xMin, xMax, yMin, yMax, W, H);
  const iCanvas = toCanvasArr(icwSpline, xMin, xMax, yMin, yMax, W, H);
  const mCanvas = toCanvasArr(mainlandSpline, xMin, xMax, yMin, yMax, W, H);

  // Inlet gap in canvas y
  const gapTopY = inletCenterY + inletHalfWidth;
  const gapBotY = inletCenterY - inletHalfWidth;
  const cGapTop = ((yMax - gapTopY) / (yMax - yMin)) * H;
  const cGapBot = ((yMax - gapBotY) / (yMax - yMin)) * H;

  const aboveGap = ([, py]: [number, number]) => py < cGapTop - 5;
  const belowGap = ([, py]: [number, number]) => py > cGapBot + 5;
  const inView   = ([, py]: [number, number]) => py >= -20 && py <= H + 20;
  const inGap    = ([, py]: [number, number]) => py >= cGapTop - 5 && py <= cGapBot + 5;

  // 1. Ocean fill (background)
  ctx.fillStyle = PALETTE.ocean;
  ctx.fillRect(0, 0, W, H);

  // 2. Mainland — solid strip from canvas left edge to mainland shore.
  // The spline runs south→north (canvas bottom→top), so mCanvas[0] is near
  // the bottom edge of the canvas. Sort by canvas-y to trace top→bottom.
  const mVis = mCanvas.filter(inView).sort(([, a], [, b]) => a - b);
  if (mVis.length >= 2) {
    ctx.fillStyle = PALETTE.mainland;
    ctx.beginPath();
    ctx.moveTo(0, 0);                                      // top-left corner
    ctx.lineTo(mVis[0][0], 0);                             // top edge to mainland
    for (const [px, py] of mVis) ctx.lineTo(px, py);      // trace shore top→bottom
    ctx.lineTo(mVis[mVis.length - 1][0], H);              // extend to canvas bottom
    ctx.lineTo(0, H);                                      // bottom-left corner
    ctx.closePath();
    ctx.fill();
  }

  // Helper: filter, sort top→bottom (ascending canvas y)
  const seg = (arr: Array<[number, number]>, pred?: (p: [number, number]) => boolean) => {
    const filtered = pred ? arr.filter(p => inView(p) && pred(p)) : arr.filter(inView);
    return filtered.sort(([, a], [, b]) => a - b);
  };

  const oAbove = seg(oCanvas, aboveGap);
  const oBelow = seg(oCanvas, belowGap);
  const iAbove = seg(iCanvas, aboveGap);
  const iBelow = seg(iCanvas, belowGap);
  const mAbove = seg(mCanvas, aboveGap);
  const mBelow = seg(mCanvas, belowGap);

  // 3. ICW water
  fillBetweenSplines(ctx, iAbove, mAbove, PALETTE.icw, H);
  fillBetweenSplines(ctx, iBelow, mBelow, PALETTE.icw, H);

  // 4. Island fill
  fillBetweenSplines(ctx, oAbove, iAbove, PALETTE.island, H);
  fillBetweenSplines(ctx, oBelow, iBelow, PALETTE.island, H);

  // 5. Inlet channel
  const oGap = seg(oCanvas, inGap);
  const iGap = seg(iCanvas, inGap);
  if (oGap.length >= 2 && iGap.length >= 2) {
    fillBetweenSplines(ctx, oGap, iGap, PALETTE.inlet, H);
  }

  // 6. Ocean shore stroke
  ctx.strokeStyle = PALETTE.shore;
  ctx.lineWidth = Math.max(1.2, W * 0.0008);
  for (const shore of [oAbove, oBelow]) {
    if (shore.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(shore[0][0], shore[0][1]);
    for (const [px, py] of shore) ctx.lineTo(px, py);
    ctx.stroke();
  }

  // 7. ICW shore stroke
  ctx.strokeStyle = PALETTE.icwShore;
  ctx.lineWidth = Math.max(0.8, W * 0.0006);
  for (const icw of [iAbove, iBelow]) {
    if (icw.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(icw[0][0], icw[0][1]);
    for (const [px, py] of icw) ctx.lineTo(px, py);
    ctx.stroke();
  }

  // 8. Depth contour arcs seaward from reference point
  const [refPx, refPy] = localToCanvas(0, 0, xMin, xMax, yMin, yMax, W, H);
  const pxPerM = W / (xMax - xMin);
  ctx.strokeStyle = 'rgba(70,120,150,0.28)';
  ctx.lineWidth = Math.max(0.7, W * 0.00045);
  ctx.setLineDash([8, 8]);
  for (const nm of [1, 2, 4]) {
    const r = nm * NM * pxPerM;
    ctx.beginPath();
    ctx.arc(refPx, refPy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

export function drawScaleBar(
  ctx: CanvasRenderingContext2D,
  xMin: number, xMax: number,
  W: number, H: number,
): void {
  const pxPerNm = (W / (xMax - xMin)) * NM;
  const barNm = 2;
  const barW = barNm * pxPerNm;
  const barH = Math.max(6, H * 0.008);
  const x = W * 0.03;
  const y = H - H * 0.04;

  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#445566' : '#EEE8DC';
    ctx.fillRect(x + i * (barW / 2), y - barH, barW / 2, barH);
  }
  ctx.strokeStyle = '#334455';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y - barH, barW, barH);

  const sz = Math.max(9, H * 0.011);
  ctx.fillStyle = '#334455';
  ctx.font = `${sz}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('0', x - 2, y - barH - 3);
  ctx.fillText(`${barNm} NM`, x + barW + 3, y - barH + barH * 0.7);
}
