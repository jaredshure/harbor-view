/**
 * Living Harbor view — approved background painting with animated cruise ships.
 *
 * Ships are composited over the background using transparent PNG sprites. One
 * cruise ship is shown at a time, selected from a configurable geographic
 * viewing zone. Position is approximated from longitude (east-west corridor
 * progress) — not a perspective projection. Visual appearance is the priority.
 *
 * The info bar is hidden when no qualifying cruise ship is active. All data
 * shown in the info bar comes from the last server report, never from
 * interpolated positions.
 */

import { Snapshot, SimVessel } from '../types.js';
import { VesselInterpolator } from '../animation/interpolator.js';
import { LIVING_HARBOR } from '../config.js';
import { loadSprites, getSpriteForVessel, drawShipSprite } from '../rendering/sprites.js';
import { drawCruiseShipProfile } from '../rendering/glyphs.js';
import { selectDisplayShip } from './ship-selection.js';

// ─── Background image ────────────────────────────────────────────────────────

let _bgImage: HTMLImageElement | null = null;
let _bgLoading = false;

function loadBackgroundImage(): void {
  if (!LIVING_HARBOR.BACKGROUND_IMAGE_URL || _bgLoading) return;
  _bgLoading = true;
  const img = new Image();
  img.onload = () => { _bgImage = img; };
  img.src = LIVING_HARBOR.BACKGROUND_IMAGE_URL;
}

// ─── Placeholder background (when no real image is configured) ────────────────

function drawPlaceholderBackground(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const horizonY = LIVING_HARBOR.horizonFrac * H;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0.0, '#4A7AAE');
  skyGrad.addColorStop(0.6, '#6A9BC8');
  skyGrad.addColorStop(1.0, '#B8D4E8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY);

  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#FFFFFF';
  for (const [xf, yf, wf, hf] of [[0.15, 0.25, 0.22, 0.06], [0.45, 0.18, 0.18, 0.05],
                                    [0.70, 0.30, 0.20, 0.07], [0.88, 0.12, 0.14, 0.04]]) {
    ctx.beginPath();
    ctx.ellipse(xf * W, yf * horizonY, wf * W, hf * horizonY, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const hazeGrad = ctx.createLinearGradient(0, horizonY - H * 0.04, 0, horizonY + H * 0.02);
  hazeGrad.addColorStop(0, 'rgba(212,228,238,0)');
  hazeGrad.addColorStop(0.5, 'rgba(212,228,238,0.45)');
  hazeGrad.addColorStop(1, 'rgba(212,228,238,0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, horizonY - H * 0.04, W, H * 0.06);

  const seaH = H - horizonY;
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  seaGrad.addColorStop(0.0, '#5A8BA8');
  seaGrad.addColorStop(0.4, '#4A7898');
  seaGrad.addColorStop(1.0, '#3D6A82');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizonY, W, seaH);

  const shoreH = Math.max(8, H * 0.012);
  const shoreGrad = ctx.createLinearGradient(0, H - shoreH, 0, H);
  shoreGrad.addColorStop(0, '#C8B888');
  shoreGrad.addColorStop(1, '#D8C89A');
  ctx.fillStyle = shoreGrad;
  ctx.fillRect(0, H - shoreH, W, shoreH);
}

// ─── Ship position helpers ────────────────────────────────────────────────────

/**
 * Map a ship's longitude to a canvas x position within the ocean corridor.
 * Corridor edges keep ships over open water and away from the hotel/beach.
 */
function corridorX(lon: number, W: number): number {
  const { frameLonLeft, frameLonRight, corridorXStart, corridorXEnd } = LIVING_HARBOR;
  const t = Math.max(0, Math.min(1, (lon - frameLonLeft) / (frameLonRight - frameLonLeft)));
  return (corridorXStart + t * (corridorXEnd - corridorXStart)) * W;
}

/** True if the ship's actual track (COG) has a positive eastward component. */
function shipFacesRight(vessel: SimVessel): boolean {
  const cog = vessel.course_over_ground ?? vessel.heading_deg ?? 90;
  return Math.sin((cog * Math.PI) / 180) >= 0;
}

// ─── Wake ────────────────────────────────────────────────────────────────────

/**
 * Draw a subtle V-shaped wake trailing behind the ship.
 * Only drawn when the position is fresh (not stale/capped).
 */
function drawWake(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  waterlineY: number,
  visibleWidth: number,
  faceRight: boolean,
  W: number,
  nowMs: number,
): void {
  // stern is opposite the direction of travel
  const sternX = faceRight ? centerX - visibleWidth / 2 : centerX + visibleWidth / 2;
  const dir = faceRight ? -1 : 1; // wake trails behind

  const maxLen = W * 0.20;
  const availLen = dir < 0 ? sternX : W - sternX;
  const wakeLen = Math.min(maxLen, availLen);
  if (wakeLen < 20) return;

  const spread = waterlineY * 0.028;
  const pulse = 0.90 + Math.sin(nowMs * 0.0011) * 0.10;

  ctx.save();
  ctx.lineCap = 'round';

  const endX = sternX + dir * wakeLen;

  // V-shaped wake arms
  const armGrad = ctx.createLinearGradient(sternX, waterlineY, endX, waterlineY);
  armGrad.addColorStop(0,   `rgba(255,255,255,${0.20 * pulse})`);
  armGrad.addColorStop(0.4, `rgba(255,255,255,${0.07 * pulse})`);
  armGrad.addColorStop(1,   'rgba(255,255,255,0)');
  ctx.strokeStyle = armGrad;

  // Upper arm
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(sternX, waterlineY);
  ctx.lineTo(endX, waterlineY - spread);
  ctx.stroke();

  // Lower arm (shallower — hull sits on the surface)
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sternX, waterlineY);
  ctx.lineTo(endX, waterlineY + spread * 0.28);
  ctx.stroke();

  // Center foam trail (brighter, shorter)
  const foamEnd = sternX + dir * wakeLen * 0.55;
  const foamGrad = ctx.createLinearGradient(sternX, waterlineY, foamEnd, waterlineY);
  foamGrad.addColorStop(0, `rgba(255,255,255,${0.32 * pulse})`);
  foamGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.lineWidth = 3.0;
  ctx.strokeStyle = foamGrad;
  ctx.beginPath();
  ctx.moveTo(sternX, waterlineY);
  ctx.lineTo(foamEnd, waterlineY);
  ctx.stroke();

  ctx.restore();
}

// ─── Info bar ─────────────────────────────────────────────────────────────────

/**
 * Three-section translucent navy bar at the bottom of the canvas.
 *
 * Section 1 (left):   ship name + year · cruise line
 * Section 2 (centre): departed port + time · next port + time
 * Section 3 (right):  passenger capacity · staterooms · crew
 */
function drawInfoBar(ctx: CanvasRenderingContext2D, W: number, H: number, vessel: SimVessel): void {
  const barH = Math.round(H * LIVING_HARBOR.infoBarHeightFrac);
  const barY = H - barH;
  const pad = W * 0.022;

  // Background
  ctx.fillStyle = 'rgba(12,22,45,0.86)';
  ctx.fillRect(0, barY, W, barH);

  // Top edge highlight
  ctx.strokeStyle = 'rgba(130,175,210,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, barY + 0.5);
  ctx.lineTo(W, barY + 0.5);
  ctx.stroke();

  // Vertical dividers at 1/3 and 2/3 of bar width
  const divH = barH * 0.48;
  const divY = barY + (barH - divH) / 2;
  ctx.strokeStyle = 'rgba(120,160,200,0.20)';
  ctx.lineWidth = 1;
  for (const f of [1 / 3, 2 / 3]) {
    const dx = Math.round(W * f);
    ctx.beginPath();
    ctx.moveTo(dx + 0.5, divY);
    ctx.lineTo(dx + 0.5, divY + divH);
    ctx.stroke();
  }

  const sW = W / 3;
  const ivory:     string = 'rgba(240,233,214,0.96)';
  const secondary: string = 'rgba(175,205,225,0.75)';

  // Typography scale — relative to bar height
  const titleSz = Math.max(14, barH * 0.295);
  const subSz   = Math.max(10, barH * 0.210);

  ctx.textBaseline = 'middle';

  // ── Section 1: ship identity (left-aligned) ───────────────────────────────
  const x1 = pad;
  const nameLabel = vessel.year_built
    ? `${vessel.name}  (${vessel.year_built})`
    : vessel.name;
  const lineLabel = vessel.cruise_line ?? '';

  const row1Y = barY + barH * (lineLabel ? 0.34 : 0.50);
  const row2Y = barY + barH * 0.72;

  ctx.textAlign = 'left';
  ctx.font = `bold ${titleSz}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = ivory;
  ctx.fillText(nameLabel, x1, row1Y);

  if (lineLabel) {
    ctx.font = `italic ${subSz}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = secondary;
    ctx.fillText(lineLabel, x1, row2Y);
  }

  // ── Section 2: voyage (center-aligned) ────────────────────────────────────
  const x2 = sW * 1.5;
  ctx.textAlign = 'center';

  const departedStr = buildVoyageLine(vessel.departed_port, vessel.departed_time, 'Departed');
  const nextPortStr  = buildVoyageLine(vessel.next_port,    vessel.next_port_time,  'Next port');

  // Fallbacks from AIS destination/origin
  const departedFb = vessel.origin      ? `From: ${vessel.origin}`      : null;
  const nextPortFb  = vessel.destination ? `To: ${vessel.destination}`   : null;

  const depLine  = departedStr ?? departedFb;
  const nextLine = nextPortStr ?? nextPortFb;

  const hasBoth = depLine !== null && nextLine !== null;
  const onlyDep = depLine !== null && nextLine === null;
  const onlyNext = nextLine !== null && depLine === null;

  if (hasBoth) {
    ctx.font = `${subSz}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = secondary;
    ctx.fillText(depLine!, x2, barY + barH * 0.34);
    ctx.font = `italic ${titleSz * 0.88}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = ivory;
    ctx.fillText(nextLine!, x2, barY + barH * 0.72);
  } else if (onlyNext || onlyDep) {
    const line = nextLine ?? depLine!;
    ctx.font = `italic ${titleSz * 0.88}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = ivory;
    ctx.fillText(line, x2, barY + barH * 0.50);
  }

  // ── Section 3: capacity (right-aligned) ───────────────────────────────────
  const x3 = W - pad;
  ctx.textAlign = 'right';

  const capLine  = buildCapacityLine(vessel.passenger_capacity, vessel.stateroom_count);
  const crewLine = vessel.crew_count != null ? `${vessel.crew_count.toLocaleString()} crew` : null;

  if (capLine !== null && crewLine !== null) {
    ctx.font = `${subSz}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = secondary;
    ctx.fillText(capLine, x3, barY + barH * 0.34);
    ctx.font = `italic ${titleSz * 0.88}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = ivory;
    ctx.fillText(crewLine, x3, barY + barH * 0.72);
  } else if (capLine !== null) {
    ctx.font = `${subSz}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = secondary;
    ctx.fillText(capLine, x3, barY + barH * 0.50);
  } else if (crewLine !== null) {
    ctx.font = `italic ${titleSz * 0.88}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = ivory;
    ctx.fillText(crewLine, x3, barY + barH * 0.50);
  } else {
    // Fallback: origin→destination route and speed from AIS
    const spd = vessel.speed_over_ground;
    const route = [vessel.origin, vessel.destination].filter(Boolean).join('  →  ');
    if (spd != null) {
      ctx.font = `bold ${titleSz * 0.88}px Georgia, 'Times New Roman', serif`;
      ctx.fillStyle = ivory;
      ctx.fillText(`${spd.toFixed(1)} kn`, x3, barY + barH * (route ? 0.34 : 0.50));
    }
    if (route) {
      ctx.font = `${subSz}px Georgia, 'Times New Roman', serif`;
      ctx.fillStyle = secondary;
      ctx.fillText(route, x3, barY + barH * (spd != null ? 0.72 : 0.50));
    }
  }
}

function buildVoyageLine(port: string | undefined, time: string | undefined, prefix: string): string | null {
  if (!port && !time) return null;
  const parts: string[] = [];
  if (port) parts.push(port);
  if (time) parts.push(time);
  return `${prefix}: ${parts.join('  ·  ')}`;
}

function buildCapacityLine(capacity: number | undefined, staterooms: number | undefined): string | null {
  if (!capacity && !staterooms) return null;
  const parts: string[] = [];
  if (capacity)   parts.push(`${capacity.toLocaleString()} guests`);
  if (staterooms) parts.push(`${staterooms.toLocaleString()} staterooms`);
  return parts.join('  ·  ');
}

// ─── View class ──────────────────────────────────────────────────────────────

export class LivingHarborView {
  private vesselInterp = new VesselInterpolator();
  private currentSnapshot: Snapshot | null = null;
  private currentMmsi: string | null = null;

  constructor() {
    loadBackgroundImage();
    loadSprites();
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

    // 1. Background
    if (_bgImage) {
      ctx.drawImage(_bgImage, 0, 0, W, H);
    } else {
      drawPlaceholderBackground(ctx, W, H);
    }

    if (!this.currentSnapshot) return;

    // 2. Select and retain the one qualifying cruise ship
    const { ship, newMmsi } = selectDisplayShip(this.currentSnapshot.vessels, this.currentMmsi);
    this.currentMmsi = newMmsi;

    if (!ship) return; // No qualifying ship — show painting only, no info bar

    // 3. Interpolated position
    const pos = this.vesselInterp.getPosition(ship.mmsi, nowMs);
    if (!pos) return;

    // 4. Screen geometry
    const x = corridorX(pos.lon, W);
    const waterlineY = LIVING_HARBOR.waterlineFrac * H;
    const visW = LIVING_HARBOR.shipWidthFrac * W;
    const faceRight = shipFacesRight(ship);
    const opacity = pos.isStale ? 0.42 : 1.0;

    // 5. Wake (drawn before ship so ship overlays it)
    if (!pos.isStale && !pos.isCapped) {
      drawWake(ctx, x, waterlineY, visW, faceRight, W, nowMs);
    }

    // 6. Ship sprite (falls back to geometric placeholder while loading)
    const sprite = getSpriteForVessel(ship);
    if (sprite) {
      drawShipSprite(ctx, sprite, x, waterlineY, visW, faceRight, opacity);
    } else {
      // Geometric placeholder — shown briefly until sprites load
      const fallbackH = visW / 4.8;
      drawCruiseShipProfile(ctx, x, waterlineY, visW, fallbackH, faceRight, pos.isStale);
    }

    // 7. Information bar
    drawInfoBar(ctx, W, H, ship);
  }
}
