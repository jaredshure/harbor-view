/**
 * Cruise ship sprite loading and rendering.
 *
 * Sprites are right-facing transparent PNGs loaded on demand by artwork class.
 * Alpha bounds are detected once after loading (using an offscreen canvas) so
 * that size and waterline placement are computed from actual visible content.
 *
 * Fallback chain: if a class's sprite file fails to load, the class's
 * configured fallback is tried. Three sprites ship with M1; the rest
 * resolve through the fallback chain until a loaded sprite is found.
 */

import type { SimVessel } from '../types.js';
import { ARTWORK_BY_CLASS } from '../registry/artwork.js';
import { resolveArtworkClass } from '../registry/index.js';
import type { ArtworkClass } from '../registry/ships.js';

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
  className: ArtworkClass;
}

// ─── Sprite cache ─────────────────────────────────────────────────────────────

const _cache    = new Map<ArtworkClass, SpriteInfo>();
const _failed   = new Set<ArtworkClass>();
let   _loadStarted = false;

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
  const threshold = 16;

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
    return { left: 0, top: 0, right: W - 1, bottom: H - 1, trimWidth: W, trimHeight: H };
  }
  return { left, top, right, bottom, trimWidth: right - left + 1, trimHeight: bottom - top + 1 };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Load all artwork sprites. Safe to call multiple times — loads only once. */
export function loadArtworkSprites(): void {
  if (_loadStarted) return;
  _loadStarted = true;

  for (const entry of ARTWORK_BY_CLASS.values()) {
    const className = entry.className;
    const img = new Image();
    img.onload = () => {
      const bounds = detectAlphaBounds(img);
      _cache.set(className, { image: img, bounds, className });
    };
    img.onerror = () => {
      _failed.add(className);
    };
    img.src = entry.spritePath;
  }
}

/** @deprecated Use loadArtworkSprites(). Kept for backward compatibility. */
export const loadSprites = loadArtworkSprites;

/**
 * Get a loaded sprite for an artwork class, following the fallback chain.
 * Returns null only when the class and all its fallbacks are not yet loaded.
 */
export function getArtworkSprite(className: ArtworkClass): SpriteInfo | null {
  const cached = _cache.get(className);
  if (cached) return cached;

  if (_failed.has(className)) {
    const entry = ARTWORK_BY_CLASS.get(className);
    if (entry?.fallback) return getArtworkSprite(entry.fallback);
    return null;
  }

  // Still loading — try fallback for now
  const entry = ARTWORK_BY_CLASS.get(className);
  if (entry?.fallback) return getArtworkSprite(entry.fallback);
  return null;
}

/**
 * Select the appropriate sprite for a vessel using the registry, then
 * artwork class resolution, then a heuristic fallback.
 */
export function getSpriteForVessel(vessel: SimVessel): SpriteInfo | null {
  const artClass = resolveArtworkClass(vessel.mmsi, vessel.name, vessel.cruise_line);
  return getArtworkSprite(artClass);
}

// ─── Rendering ────────────────────────────────────────────────────────────────

/**
 * Draw a ship sprite onto the canvas.
 *
 * @param centerX     Horizontal center of the ship on the canvas.
 * @param waterlineY  Where the hull bottom (waterline) should land.
 * @param targetWidth Desired visible content width in canvas pixels.
 * @param faceRight   true → sprite as-is (right-facing); false → flip.
 * @param opacity     Overall opacity (use < 1 for stale or transition ships).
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
  const visH  = bounds.trimHeight * scale;

  const drawX = centerX - targetWidth / 2;
  const drawY = waterlineY - visH;

  ctx.save();
  ctx.globalAlpha = opacity;

  if (!faceRight) {
    ctx.transform(-1, 0, 0, 1, 2 * centerX, 0);
  }

  ctx.drawImage(
    image,
    bounds.left, bounds.top,
    bounds.trimWidth, bounds.trimHeight,
    drawX, drawY,
    targetWidth, visH,
  );

  ctx.restore();
}
