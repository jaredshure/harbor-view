/**
 * Living Harbor view — photorealistic coastal scene with animated cruise ships.
 *
 * Background: a real photograph when configured, otherwise a painted placeholder
 * sky/ocean scene. Cruise ships are side-profile silhouettes positioned using
 * perspective projection from the vantage point.
 *
 * Dead-reckoning provides smooth animation between data refreshes.
 * Authoritative data (name, destination, speed) in the info bar always comes
 * from the last server report — never from interpolated positions.
 */

import { Snapshot, SimVessel } from '../types.js';
import { VesselInterpolator } from '../animation/interpolator.js';
import { toXY, NM } from '../geometry.js';
import { LIVING_HARBOR } from '../config.js';
import { drawCruiseShipProfile } from '../rendering/glyphs.js';

let _bgImage: HTMLImageElement | null = null;
let _bgLoading = false;

function loadBackgroundImage(): void {
  if (!LIVING_HARBOR.BACKGROUND_IMAGE_URL || _bgLoading) return;
  _bgLoading = true;
  const img = new Image();
  img.onload = () => { _bgImage = img; };
  img.src = LIVING_HARBOR.BACKGROUND_IMAGE_URL;
}

/** Draw the placeholder ocean/sky scene when no photograph is configured. */
function drawPlaceholderBackground(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
): void {
  const horizonY = LIVING_HARBOR.horizonFrac * H;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0.0, '#4A7AAE');
  skyGrad.addColorStop(0.6, '#6A9BC8');
  skyGrad.addColorStop(1.0, '#B8D4E8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY);

  // Subtle cloud hints (very faint lighter patches in the sky)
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
    const cx2 = xf * W;
    const cy2 = yf * horizonY;
    const cw = wf * W;
    const ch = hf * horizonY;
    ctx.beginPath();
    ctx.ellipse(cx2, cy2, cw, ch, 0, 0, Math.PI * 2);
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

  // Subtle wave texture (very faint horizontal lines)
  ctx.save();
  ctx.globalAlpha = 0.04;
  ctx.strokeStyle = '#A0C8D8';
  ctx.lineWidth = 1;
  const numWaves = Math.floor(seaH / 22);
  for (let i = 0; i < numWaves; i++) {
    const wy = horizonY + (i / numWaves) * seaH * 0.85 + 15;
    // Slight wobble per wave row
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

  // Beach/shore strip at the very bottom
  const shoreH = Math.max(8, H * 0.012);
  const shoreGrad = ctx.createLinearGradient(0, H - shoreH, 0, H);
  shoreGrad.addColorStop(0, '#C8B888');
  shoreGrad.addColorStop(1, '#D8C89A');
  ctx.fillStyle = shoreGrad;
  ctx.fillRect(0, H - shoreH, W, shoreH);
}

function shipCanvasX(lon: number, W: number): number {
  const { horizonLeftLon, horizonRightLon } = LIVING_HARBOR;
  return ((lon - horizonLeftLon) / (horizonRightLon - horizonLeftLon)) * W;
}

function shipCanvasY(distanceNm: number, H: number): number {
  const horizonY = LIVING_HARBOR.horizonFrac * H;
  const maxVisibleNm = 12;
  const heightFrac = 1 - Math.min(distanceNm / maxVisibleNm, 0.98);
  return horizonY + heightFrac * (H - horizonY) * 0.85;
}

function shipScale(distanceNm: number, H: number): number {
  const { shipBaseScale, shipDecayExp } = LIVING_HARBOR;
  return shipBaseScale * H * Math.exp(-shipDecayExp * distanceNm);
}

function drawInfoBar(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  cruiseVessels: SimVessel[],
): void {
  const barH = LIVING_HARBOR.infoBarHeight;
  const barY = H - barH;

  // Dark translucent strip
  ctx.fillStyle = 'rgba(15,25,35,0.72)';
  ctx.fillRect(0, barY, W, barH);

  // Subtle top border
  ctx.strokeStyle = 'rgba(120,170,200,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, barY);
  ctx.lineTo(W, barY);
  ctx.stroke();

  if (cruiseVessels.length === 0) return;

  const colW = W / cruiseVessels.length;
  const nameSz = Math.max(13, barH * 0.28);
  const detailSz = Math.max(10, barH * 0.20);

  for (let i = 0; i < cruiseVessels.length; i++) {
    const v = cruiseVessels[i];
    const x = i * colW + colW * 0.06;
    const centerY = barY + barH * 0.5;

    // Ship name
    ctx.font = `${nameSz}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = 'rgba(240,235,225,0.95)';
    ctx.textAlign = 'left';
    ctx.fillText(v.name, x, centerY - detailSz * 0.4);

    // Route and speed details
    const origin = v.origin ?? '';
    const dest = v.destination ?? '';
    const spd = v.speed_over_ground != null
      ? `${v.speed_over_ground.toFixed(1)} kn`
      : '';
    const route = origin && dest
      ? `${origin}  →  ${dest}`
      : dest || origin;
    const detail = [route, spd].filter(Boolean).join('   ·   ');

    ctx.font = `${detailSz}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = 'rgba(170,195,215,0.80)';
    ctx.fillText(detail, x, centerY + detailSz * 1.1);

    // Separator between ships
    if (i < cruiseVessels.length - 1) {
      ctx.strokeStyle = 'rgba(120,150,170,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo((i + 1) * colW, barY + barH * 0.15);
      ctx.lineTo((i + 1) * colW, barY + barH * 0.85);
      ctx.stroke();
    }
  }
}

export class LivingHarborView {
  private vesselInterp = new VesselInterpolator();
  private currentSnapshot: Snapshot | null = null;

  constructor() {
    loadBackgroundImage();
  }

  updateSnapshot(snapshot: Snapshot): void {
    this.currentSnapshot = snapshot;
    for (const v of snapshot.vessels) {
      if (v.vessel_type === 'cruise') this.vesselInterp.update(v);
    }

    const cruiseMmsis = new Set(
      snapshot.vessels
        .filter(v => v.vessel_type === 'cruise')
        .map(v => v.mmsi),
    );
    this.vesselInterp.removeAbsent(cruiseMmsis);
  }

  draw(ctx: CanvasRenderingContext2D, W: number, H: number, nowMs: number): void {
    ctx.clearRect(0, 0, W, H);

    // Background
    if (_bgImage) {
      ctx.drawImage(_bgImage, 0, 0, W, H);
    } else {
      drawPlaceholderBackground(ctx, W, H);
    }

    if (!this.currentSnapshot) return;

    const cruiseVessels = this.currentSnapshot.vessels.filter(
      v => v.vessel_type === 'cruise',
    );

    // Draw cruise ships
    const visibleCruise: SimVessel[] = [];

    for (const vessel of cruiseVessels) {
      const pos = this.vesselInterp.getPosition(vessel.mmsi, nowMs);
      if (!pos) continue;

      const [xLocal, yLocal] = toXY(pos.lat, pos.lon);
      const distanceNm = Math.sqrt(xLocal ** 2 + yLocal ** 2) / NM;

      // Only show ships within reasonable viewing range
      if (distanceNm > 11) continue;
      // Only show ships in the seaward half of the view
      if (xLocal < -500) continue;

      const cx = shipCanvasX(pos.lon, W);
      const cy = shipCanvasY(distanceNm, H);
      const scale = shipScale(distanceNm, H);

      if (scale < 3) continue; // too small to see

      const spriteW = scale * 5.0;
      const spriteH = scale * 1.4;

      drawCruiseShipProfile(
        ctx, cx, cy, spriteW, spriteH,
        vessel.heading_deg ?? 0,
        pos.isStale,
      );

      visibleCruise.push(vessel);
    }

    // Info bar (only when cruise ships are visible)
    drawInfoBar(ctx, W, H, visibleCruise);
  }
}
