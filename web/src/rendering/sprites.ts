/**
 * Cruise ship sprite loading and rendering.
 *
 * All sprites are right-facing transparent PNGs. Alpha bounds are detected
 * once after loading (using an offscreen canvas) so that size and waterline
 * placement are computed from the actual visible content rather than the
 * full padded image dimensions.
 *
 * Sprites are rendered with ctx.drawImage of the trimmed source region.
 * Left-facing ships are mirrored with a horizontal canvas flip.
 */

import type { SimVessel } from '../types.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AlphaBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  trimWidth: number;
  trimHeight: number;
}

export interface SpriteInfo {
  image: HTMLImageElement;
  bounds: AlphaBounds;
}

export type SpriteName = 'disney' | 'celebrity' | 'royal-caribbean';

// ─── Sprite registry ──────────────────────────────────────────────────────────

const SPRITE_URLS: Record<SpriteName, string> = {
  'disney':          '/sprites/disney-cruise-ship.png',
  'celebrity':       '/sprites/celebrity-cruise-ship.png',
  'royal-caribbean': '/sprites/royal-caribbean-cruise-ship.png',
};

const _cache = new Map<SpriteName, SpriteInfo>();
let _loadStarted = false;

// ─── Alpha bounds detection ───────────────────────────────────────────────────

function detectAlphaBounds(img: HTMLImageElement): AlphaBounds {
  const W = img.naturalWidth;
  const H = img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);

  const { data } = ctx.getImageData(0, 0, W, H);
  const threshold = 16; // ignore near-transparent fringe pixels

  let left = W, right = 0, top = H, bottom = 0;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > threshold) {
        if (x < left)   left   = x;
        if (x > right)  right  = x;
        if (y < top)    top    = y;
        if (y > bottom) bottom = y;
      }
    }
  }

  if (left > right || top > bottom) {
    // Fully transparent (shouldn't happen with real sprites)
    return { left: 0, top: 0, right: W - 1, bottom: H - 1, trimWidth: W, trimHeight: H };
  }

  return { left, top, right, bottom, trimWidth: right - left + 1, trimHeight: bottom - top + 1 };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function loadSprites(): void {
  if (_loadStarted) return;
  _loadStarted = true;

  for (const [name, url] of Object.entries(SPRITE_URLS) as [SpriteName, string][]) {
    const img = new Image();
    img.onload = () => {
      const bounds = detectAlphaBounds(img);
      _cache.set(name, { image: img, bounds });
    };
    img.onerror = () => {
      console.warn(`[sprites] Failed to load sprite: ${url}`);
    };
    img.src = url;
  }
}

export function getSprite(name: SpriteName): SpriteInfo | null {
  return _cache.get(name) ?? null;
}

/** Select the appropriate sprite for a vessel based on name / cruise line. */
export function getSpriteForVessel(vessel: SimVessel): SpriteInfo | null {
  const lname = vessel.name.toLowerCase();
  const lline = (vessel.cruise_line ?? '').toLowerCase();

  if (lname.includes('disney') || lline.includes('disney')) {
    return getSprite('disney');
  }
  if (lname.includes('celebrity') || lline.includes('celebrity')) {
    return getSprite('celebrity');
  }
  if (
    lname.includes('royal') || lline.includes('royal') ||
    lname.includes('caribbean') || lline.includes('caribbean')
  ) {
    return getSprite('royal-caribbean');
  }

  // No matched sprite — caller will use the geometric placeholder
  return null;
}

// ─── Rendering ────────────────────────────────────────────────────────────────

/**
 * Draw a ship sprite onto the canvas.
 *
 * @param centerX       Horizontal center of the ship on the canvas.
 * @param waterlineY    Where the hull bottom (waterline) should land.
 * @param targetWidth   Desired visible content width in canvas pixels.
 * @param faceRight     true → sprite as-is (right-facing); false → flip.
 * @param opacity       Overall opacity (use < 1 for stale ships).
 */
export function drawShipSprite(
  ctx: CanvasRenderingContext2D,
  sprite: SpriteInfo,
  centerX: number,
  waterlineY: number,
  targetWidth: number,
  faceRight: boolean,
  opacity: number,
): void {
  const { image, bounds } = sprite;
  const scale = targetWidth / bounds.trimWidth;
  const visH = bounds.trimHeight * scale;

  const drawX = centerX - targetWidth / 2;
  const drawY = waterlineY - visH;

  ctx.save();
  ctx.globalAlpha = opacity;

  if (!faceRight) {
    // Mirror horizontally around the ship's visual center
    ctx.transform(-1, 0, 0, 1, 2 * centerX, 0);
  }

  ctx.drawImage(
    image,
    bounds.left, bounds.top,           // source: trimmed start
    bounds.trimWidth, bounds.trimHeight, // source: trimmed size
    drawX, drawY,                        // dest: top-left
    targetWidth, visH,                   // dest: scaled size
  );

  ctx.restore();
}
