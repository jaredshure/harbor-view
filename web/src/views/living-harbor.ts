/**
 * Living Harbor view — photorealistic coastal scene with animated cruise ships.
 *
 * Living Harbor is animated photographic artwork driven by real marine traffic.
 * It shows one cruise ship at a time, selected from within a configurable
 * geographic viewing zone. Ship position is approximated from longitude (east-
 * west progress through the zone) — not a perspective projection. Visual
 * appearance is prioritized over optical accuracy.
 *
 * Background: a real photograph when configured, otherwise a painted placeholder
 * sky/ocean scene. The info bar is hidden when no qualifying cruise ship is active.
 *
 * Authoritative data (name, destination, speed) in the info bar always comes
 * from the last server report — never from interpolated positions.
 */

import { Snapshot, SimVessel } from '../types.js';
import { VesselInterpolator } from '../animation/interpolator.js';
import { LIVING_HARBOR } from '../config.js';
import { drawCruiseShipProfile } from '../rendering/glyphs.js';
import { selectDisplayShip } from './ship-selection.js';

let _bgImage: HTMLImageElement | null = null;
let _bgLoading = false;

function loadBackgroundImage(): void {
  if (!LIVING_HARBOR.BACKGROUND_IMAGE_URL || _bgLoading) return;
  _bgLoading = true;
  const img = new Image();
  img.onload = () => { _bgImage = img; };
  img.src = LIVING_HARBOR.BACKGROUND_IMAGE_URL;
}

function drawPlaceholderBackground(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const horizonY = LIVING_HARBOR.horizonFrac * H;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0.0, '#4A7AAE');
  skyGrad.addColorStop(0.6, '#6A9BC8');
  skyGrad.addColorStop(1.0, '#B8D4E8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY);

  // Subtle cloud hints
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#FFFFFF';
  const cloudData = [
    [0.15, 0.25, 0.22, 0.06],
    [0.45, 0.18, 0.18, 0.05],
    [0.70, 0.30, 0.20, 0.07],
    [0.88, 0.12, 0.14, 0.04],
  ];
  for (const [xf, yf, wf, hf] of cloudData) {
    ctx.beginPath();
    ctx.ellipse(xf * W, yf * horizonY, wf * W, hf * horizonY, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Horizon haze
  const hazeGrad = ctx.createLinearGradient(0, horizonY - H * 0.04, 0, horizonY + H * 0.02);
  hazeGrad.addColorStop(0, 'rgba(212,228,238,0)');
  hazeGrad.addColorStop(0.5, 'rgba(212,228,238,0.45)');
  hazeGrad.addColorStop(1, 'rgba(212,228,238,0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, horizonY - H * 0.04, W, H * 0.06);

  // Ocean gradient
  const seaH = H - horizonY;
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  seaGrad.addColorStop(0.0, '#5A8BA8');
  seaGrad.addColorStop(0.4, '#4A7898');
  seaGrad.addColorStop(1.0, '#3D6A82');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizonY, W, seaH);

  // Subtle wave texture
  ctx.save();
  ctx.globalAlpha = 0.04;
  ctx.strokeStyle = '#A0C8D8';
  ctx.lineWidth = 1;
  const numWaves = Math.floor(seaH / 22);
  for (let i = 0; i < numWaves; i++) {
    const wy = horizonY + (i / numWaves) * seaH * 0.85 + 15;
    const amp = Math.sin(i * 0.8 + 1.4) * 4;
    ctx.beginPath();
    ctx.moveTo(0, wy + amp);
    for (let wx = 0; wx < W; wx += 40) {
      ctx.lineTo(wx + 20, wy + Math.sin(wx * 0.02 + i * 0.4) * 2);
      ctx.lineTo(wx + 40, wy + amp);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Shore strip at the very bottom
  const shoreH = Math.max(8, H * 0.012);
  const shoreGrad = ctx.createLinearGradient(0, H - shoreH, 0, H);
  shoreGrad.addColorStop(0, '#C8B888');
  shoreGrad.addColorStop(1, '#D8C89A');
  ctx.fillStyle = shoreGrad;
  ctx.fillRect(0, H - shoreH, W, shoreH);
}

/**
 * Map a ship's longitude to horizontal canvas position.
 * t=0 at frameLonLeft → left edge; t=1 at frameLonRight → right edge.
 */
function shipX(lon: number, W: number): number {
  const { frameLonLeft, frameLonRight } = LIVING_HARBOR;
  const t = Math.max(0, Math.min(1, (lon - frameLonLeft) / (frameLonRight - frameLonLeft)));
  return t * W;
}

/**
 * Map a ship's longitude to vertical canvas position and sprite height.
 * Ships farther east (larger t) are higher on screen and smaller.
 */
function shipGeometry(lon: number, H: number): { y: number; height: number } {
  const {
    frameLonLeft, frameLonRight,
    shipNearVerticalFrac, shipFarVerticalFrac,
    shipNearSizeFrac, shipFarSizeFrac,
  } = LIVING_HARBOR;
  const t = Math.max(0, Math.min(1, (lon - frameLonLeft) / (frameLonRight - frameLonLeft)));
  const y = (shipNearVerticalFrac + t * (shipFarVerticalFrac - shipNearVerticalFrac)) * H;
  const height = (shipNearSizeFrac + t * (shipFarSizeFrac - shipNearSizeFrac)) * H;
  return { y, height };
}

/**
 * True if the ship's course over ground has a positive eastward component,
 * meaning the ship appears to move right across the frame and faces right.
 * Prefers COG; falls back to heading.
 */
function shipFacesRight(vessel: SimVessel): boolean {
  const cog = vessel.course_over_ground ?? vessel.heading_deg ?? 90;
  return Math.sin((cog * Math.PI) / 180) >= 0;
}

function drawInfoBar(ctx: CanvasRenderingContext2D, W: number, H: number, vessel: SimVessel): void {
  const barH = LIVING_HARBOR.infoBarHeight;
  const barY = H - barH;

  ctx.fillStyle = 'rgba(15,25,35,0.72)';
  ctx.fillRect(0, barY, W, barH);

  ctx.strokeStyle = 'rgba(120,170,200,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, barY);
  ctx.lineTo(W, barY);
  ctx.stroke();

  const nameSz = Math.max(13, barH * 0.28);
  const detailSz = Math.max(10, barH * 0.20);
  const x = W * 0.06;
  const centerY = barY + barH * 0.5;

  ctx.font = `${nameSz}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = 'rgba(240,235,225,0.95)';
  ctx.textAlign = 'left';
  ctx.fillText(vessel.name, x, centerY - detailSz * 0.4);

  const origin = vessel.origin ?? '';
  const dest = vessel.destination ?? '';
  const spd = vessel.speed_over_ground != null
    ? `${vessel.speed_over_ground.toFixed(1)} kn`
    : '';
  const route = origin && dest ? `${origin}  →  ${dest}` : dest || origin;
  const detail = [route, spd].filter(Boolean).join('   ·   ');

  ctx.font = `${detailSz}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = 'rgba(170,195,215,0.80)';
  ctx.fillText(detail, x, centerY + detailSz * 1.1);
}

export class LivingHarborView {
  private vesselInterp = new VesselInterpolator();
  private currentSnapshot: Snapshot | null = null;
  private currentMmsi: string | null = null;

  constructor() {
    loadBackgroundImage();
  }

  /** Clear interpolation state and ship selection. Call before applying a new scenario. */
  reset(): void {
    this.vesselInterp.clear();
    this.currentMmsi = null;
    this.currentSnapshot = null;
  }

  updateSnapshot(snapshot: Snapshot): void {
    this.currentSnapshot = snapshot;
    for (const v of snapshot.vessels) {
      if (v.vessel_type === 'cruise') this.vesselInterp.update(v);
    }
    const cruiseMmsis = new Set(
      snapshot.vessels.filter(v => v.vessel_type === 'cruise').map(v => v.mmsi),
    );
    this.vesselInterp.removeAbsent(cruiseMmsis);
  }

  draw(ctx: CanvasRenderingContext2D, W: number, H: number, nowMs: number): void {
    ctx.clearRect(0, 0, W, H);

    if (_bgImage) {
      ctx.drawImage(_bgImage, 0, 0, W, H);
    } else {
      drawPlaceholderBackground(ctx, W, H);
    }

    if (!this.currentSnapshot) return;

    // Select and retain the one qualifying cruise ship
    const { ship, newMmsi } = selectDisplayShip(this.currentSnapshot.vessels, this.currentMmsi);
    this.currentMmsi = newMmsi;

    if (!ship) return; // No qualifying ship — show ocean only, no info bar

    const pos = this.vesselInterp.getPosition(ship.mmsi, nowMs);
    if (!pos) return;

    const x = shipX(pos.lon, W);
    const { y, height } = shipGeometry(pos.lon, H);
    const width = height * 4.2; // typical modern cruise ship aspect ratio

    drawCruiseShipProfile(ctx, x, y, width, height, shipFacesRight(ship), pos.isStale);
    drawInfoBar(ctx, W, H, ship);
  }
}
