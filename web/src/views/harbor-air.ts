/**
 * Harbor & Air overhead map view.
 *
 * Canvas-based rendering of the Fort Lauderdale / Port Everglades area.
 * Shows marine vessels (NOAA-style glyphs) and aircraft. Calm, restrained,
 * consistent with the existing Python chart visual language.
 */

import { Snapshot, SimVessel, Aircraft } from '../types.js';
import { VesselInterpolator, AircraftInterpolator } from '../animation/interpolator.js';
import { drawCoastline, drawScaleBar } from '../rendering/coastline.js';
import { drawVesselGlyph, drawAircraftGlyph } from '../rendering/glyphs.js';
import { toXY, solveViewport, localToCanvas } from '../geometry.js';
import { CHART } from '../config.js';

const VESSEL_SIZES: Record<SimVessel['vessel_type'], number> = {
  cruise:  18,
  cargo:   13,
  tanker:  13,
  tug:     9,
  pilot:   8,
  unknown: 10,
};

function drawHomeMarker(
  ctx: CanvasRenderingContext2D,
  px: number, py: number,
  size: number,
): void {
  const w = size;
  const h = size * 1.6;
  ctx.save();
  ctx.translate(px, py);
  ctx.strokeStyle = '#334466';
  ctx.lineWidth = Math.max(0.8, size * 0.06);

  // Two tower outlines side-by-side
  for (const dx of [-w * 0.28, w * 0.05]) {
    ctx.beginPath();
    ctx.rect(dx, -h, w * 0.22, h);
    ctx.stroke();
  }
  // Base
  ctx.beginPath();
  ctx.rect(-w * 0.32, 0, w * 0.54, h * 0.12);
  ctx.stroke();

  ctx.restore();
}

function drawVesselLabel(
  ctx: CanvasRenderingContext2D,
  name: string,
  px: number, py: number,
  size: number,
  isStale: boolean,
): void {
  const short = name.length > 12 ? name.slice(0, 10) + '…' : name;
  ctx.save();
  ctx.font = `${Math.max(8, size * 0.7)}px system-ui, sans-serif`;
  ctx.fillStyle = isStale
    ? 'rgba(180,120,60,0.75)'
    : 'rgba(40,55,70,0.80)';
  ctx.textAlign = 'left';
  ctx.fillText(short, px + size * 0.75, py - size * 0.3);
  ctx.restore();
}

function drawAircraftLabel(
  ctx: CanvasRenderingContext2D,
  aircraft: Aircraft,
  px: number, py: number,
  labelSize: number,
): void {
  ctx.save();
  ctx.font = `${labelSize}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(40,55,80,0.75)';
  ctx.textAlign = 'left';
  const callsign = aircraft.callsign ?? aircraft.icao24;
  const alt = aircraft.altitude_ft != null
    ? `${Math.round(aircraft.altitude_ft / 100) * 100}'`
    : '';
  ctx.fillText(callsign, px + 12, py - 3);
  if (alt) {
    ctx.fillStyle = 'rgba(60,80,110,0.60)';
    ctx.fillText(alt, px + 12, py + labelSize + 1);
  }
  ctx.restore();
}

export class HarborAirView {
  private vesselInterp = new VesselInterpolator();
  private aircraftInterp = new AircraftInterpolator();
  private currentSnapshot: Snapshot | null = null;

  /** Clear interpolation state. Call before applying a new scenario. */
  reset(): void {
    this.vesselInterp.clear();
    this.aircraftInterp.clear();
    this.currentSnapshot = null;
  }

  updateSnapshot(snapshot: Snapshot): void {
    this.currentSnapshot = snapshot;
    for (const v of snapshot.vessels) this.vesselInterp.update(v);
    for (const a of snapshot.aircraft) this.aircraftInterp.update(a);

    const mmsis = new Set(snapshot.vessels.map(v => v.mmsi));
    const icao24s = new Set(snapshot.aircraft.map(a => a.icao24));
    this.vesselInterp.removeAbsent(mmsis);
    this.aircraftInterp.removeAbsent(icao24s);
  }

  draw(ctx: CanvasRenderingContext2D, W: number, H: number, nowMs: number): void {
    ctx.clearRect(0, 0, W, H);

    const aspect = H / W;
    const [xMin, xMax, yMin, yMax] = solveViewport(CHART.seawardRangeNm, aspect);

    // 1. Coastline (fills background, draws ocean/land/island/ICW)
    drawCoastline(ctx, xMin, xMax, yMin, yMax, W, H);

    // 2. Reference point home marker
    const [refPx, refPy] = localToCanvas(0, 0, xMin, xMax, yMin, yMax, W, H);
    drawHomeMarker(ctx, refPx, refPy, Math.max(10, W * 0.012));

    if (!this.currentSnapshot) {
      drawScaleBar(ctx, xMin, xMax, W, H);
      return;
    }

    // 3. Vessel glyphs
    for (const vessel of this.currentSnapshot.vessels) {
      const pos = this.vesselInterp.getPosition(vessel.mmsi, nowMs);
      if (!pos) continue;

      const [xLocal, yLocal] = toXY(pos.lat, pos.lon);
      if (xLocal < xMin || xLocal > xMax || yLocal < yMin || yLocal > yMax) continue;

      const [px, py] = localToCanvas(xLocal, yLocal, xMin, xMax, yMin, yMax, W, H);
      const size = Math.max(5, (VESSEL_SIZES[vessel.vessel_type] ?? 10) * (W / 1920));

      drawVesselGlyph(
        ctx, px, py,
        vessel.heading_deg ?? vessel.course_over_ground ?? 0,
        size,
        vessel.vessel_type,
        pos.isStale,
      );
      drawVesselLabel(ctx, vessel.name, px, py, size, pos.isStale);
    }

    // 4. Aircraft glyphs
    for (const aircraft of this.currentSnapshot.aircraft) {
      const pos = this.aircraftInterp.getPosition(aircraft.icao24, nowMs);
      if (!pos) continue;

      const [xLocal, yLocal] = toXY(pos.lat, pos.lon);
      if (xLocal < xMin || xLocal > xMax || yLocal < yMin || yLocal > yMax) continue;

      const [px, py] = localToCanvas(xLocal, yLocal, xMin, xMax, yMin, yMax, W, H);
      const size = Math.max(8, 14 * (W / 1920));

      drawAircraftGlyph(
        ctx, px, py,
        aircraft.heading_deg ?? aircraft.course_over_ground ?? 0,
        size,
        pos.isStale,
      );
      drawAircraftLabel(ctx, aircraft, px, py, Math.max(7, 9 * (W / 1920)));
    }

    // 5. Scale bar
    drawScaleBar(ctx, xMin, xMax, W, H);
  }
}
