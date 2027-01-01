/**
 * Canvas vessel and aircraft glyphs.
 *
 * Vessel glyphs for Harbor & Air match the NOAA hull style from the Python
 * glyphs.py: sharp pointed bow, flat stern, nose pointing +y (north/up) in
 * unit space, rotated at draw time.
 *
 * Living Harbor cruise ship sprites are side-profile silhouettes — entirely
 * different from the overhead chart glyphs.
 */

import { SimVessel } from '../types.js';

type VesselType = SimVessel['vessel_type'];

interface HullSpec {
  length: number;
  beam: number;
  bowLen: number; // fraction of half-length for bow shoulder
}

const HULL_SPECS: Record<VesselType, HullSpec> = {
  cruise:  { length: 1.0, beam: 0.30, bowLen: 0.14 },
  cargo:   { length: 1.0, beam: 0.18, bowLen: 0.30 },
  tanker:  { length: 0.95, beam: 0.32, bowLen: 0.08 },
  tug:     { length: 0.42, beam: 0.32, bowLen: 0.06 },
  pilot:   { length: 0.40, beam: 0.14, bowLen: 0.18 },
  unknown: { length: 0.50, beam: 0.20, bowLen: 0.12 },
};

const VESSEL_FILL: Record<VesselType, string> = {
  cruise:  '#D4E8F4',
  cargo:   '#C8D4CC',
  tanker:  '#D4C8B8',
  tug:     '#C8C0B0',
  pilot:   '#B8CCB8',
  unknown: '#C8C8C8',
};

const VESSEL_STROKE: Record<VesselType, string> = {
  cruise:  '#5A88A8',
  cargo:   '#4A6858',
  tanker:  '#7A6848',
  tug:     '#685848',
  pilot:   '#486848',
  unknown: '#888888',
};

/**
 * Draw a NOAA-style overhead hull glyph at (cx, cy) on the canvas.
 *
 * headingDeg: 0=north, clockwise — same convention as AIS.
 * size: diameter in pixels (the hull's length spans this).
 */
export function drawVesselGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headingDeg: number,
  size: number,
  type: VesselType,
  isStale: boolean,
): void {
  const spec = HULL_SPECS[type];
  const hl = (size * spec.length) / 2;
  const hb = (size * spec.beam) / 2;
  const bowShoulderY = hl - size * spec.bowLen;

  ctx.save();
  ctx.translate(cx, cy);
  // Canvas 0° is right (+x), compass 0° is up (-y). Rotate so heading=0 (north) points up.
  ctx.rotate(((headingDeg - 0) * Math.PI) / 180);

  ctx.globalAlpha = isStale ? 0.35 : 0.9;

  ctx.beginPath();
  ctx.moveTo(0, -hl);               // bow tip (north in local space)
  ctx.lineTo(hb, -bowShoulderY);    // starboard shoulder
  ctx.lineTo(hb, hl);               // stern starboard
  ctx.lineTo(-hb, hl);              // stern port
  ctx.lineTo(-hb, -bowShoulderY);   // port shoulder
  ctx.closePath();

  ctx.fillStyle = VESSEL_FILL[type];
  ctx.fill();
  ctx.strokeStyle = VESSEL_STROKE[type];
  ctx.lineWidth = isStale ? 0.8 : 1.2;
  if (isStale) {
    ctx.setLineDash([3, 3]);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

/**
 * Draw an aircraft symbol — a small arrow/chevron indicating direction.
 */
export function drawAircraftGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headingDeg: number,
  size: number,
  isStale: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(((headingDeg - 0) * Math.PI) / 180);
  ctx.globalAlpha = isStale ? 0.3 : 0.75;

  const h = size * 0.6;
  const w = size * 0.45;

  // Fuselage: narrow line pointing forward
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.lineTo(0, h * 0.4);
  ctx.strokeStyle = '#334455';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Wings: spread to sides at mid-body
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.lineTo(w, 0);
  ctx.stroke();

  // Tail: small horizontal at rear
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, h * 0.4);
  ctx.lineTo(w * 0.4, h * 0.4);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw a cruise ship profile silhouette for the Living Harbor view.
 *
 * This is a side-on view, not an overhead chart glyph. The ship is drawn
 * facing right (east / heading 90°). Flip horizontally for westbound ships.
 *
 * spriteWidth, spriteHeight: the bounding box to fill.
 */
export function drawCruiseShipProfile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spriteWidth: number,
  spriteHeight: number,
  headingDeg: number,
  isStale: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Ships heading west (225–315°) face left
  const facingLeft = headingDeg > 180 && headingDeg <= 360;
  if (facingLeft) ctx.scale(-1, 1);

  ctx.globalAlpha = isStale ? 0.38 : 0.92;

  const w = spriteWidth;
  const h = spriteHeight;
  const hw = w / 2;
  const hh = h / 2;

  // Hull
  ctx.beginPath();
  ctx.moveTo(-hw, hh * 0.15);          // bow waterline (right side in local)
  ctx.lineTo(-hw + w * 0.06, hh);      // bow keel
  ctx.lineTo(hw - w * 0.02, hh);       // stern keel
  ctx.lineTo(hw, hh * 0.4);            // stern transom
  ctx.lineTo(hw, -hh * 0.05);          // stern hull top
  ctx.lineTo(-hw + w * 0.04, -hh * 0.05);
  ctx.closePath();
  ctx.fillStyle = '#EDE8E0';
  ctx.fill();
  ctx.strokeStyle = '#A8A098';
  ctx.lineWidth = Math.max(1, h * 0.025);
  ctx.stroke();

  // Superstructure — main block
  const supLeft = -hw + w * 0.08;
  const supRight = hw - w * 0.18;
  const supBottom = -hh * 0.05;
  const supTop = -hh * 0.75;
  ctx.beginPath();
  ctx.rect(supLeft, supTop, supRight - supLeft, supBottom - supTop);
  ctx.fillStyle = '#F5F2EC';
  ctx.fill();
  ctx.strokeStyle = '#B0A898';
  ctx.lineWidth = Math.max(0.8, h * 0.018);
  ctx.stroke();

  // Bridge / wheelhouse (forward, top)
  const bridgeLeft = -hw + w * 0.08;
  const bridgeRight = bridgeLeft + (supRight - supLeft) * 0.38;
  ctx.beginPath();
  ctx.rect(bridgeLeft, supTop - h * 0.18, bridgeRight - bridgeLeft, h * 0.18);
  ctx.fillStyle = '#EAE6DE';
  ctx.fill();
  ctx.strokeStyle = '#B0A898';
  ctx.lineWidth = Math.max(0.6, h * 0.015);
  ctx.stroke();

  // Deck lines (faint horizontal stripes across superstructure)
  const numDecks = Math.max(2, Math.floor(h / 12));
  ctx.strokeStyle = '#C8C0B4';
  ctx.lineWidth = Math.max(0.5, h * 0.01);
  for (let i = 1; i < numDecks; i++) {
    const dy = supTop + ((supBottom - supTop) * i) / numDecks;
    ctx.beginPath();
    ctx.moveTo(supLeft + 1, dy);
    ctx.lineTo(supRight - 1, dy);
    ctx.stroke();
  }

  // Funnel (aft, above superstructure)
  const funnelCx = hw - w * 0.22;
  const funnelW = w * 0.055;
  const funnelH = h * 0.22;
  ctx.beginPath();
  ctx.rect(funnelCx - funnelW / 2, supTop - funnelH, funnelW, funnelH);
  ctx.fillStyle = '#CC4433';
  ctx.fill();
  ctx.strokeStyle = '#AA3322';
  ctx.lineWidth = Math.max(0.6, h * 0.012);
  ctx.stroke();

  // Waterline stripe
  ctx.beginPath();
  ctx.moveTo(-hw + w * 0.03, hh * 0.15);
  ctx.lineTo(hw - w * 0.02, hh * 0.15);
  ctx.strokeStyle = '#4A88A8';
  ctx.lineWidth = Math.max(1, h * 0.028);
  ctx.stroke();

  if (isStale) {
    // Dashed outline
    ctx.beginPath();
    ctx.rect(-hw, supTop, w, hh - supTop);
    ctx.strokeStyle = 'rgba(255,120,60,0.6)';
    ctx.lineWidth = Math.max(1.5, h * 0.03);
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}
