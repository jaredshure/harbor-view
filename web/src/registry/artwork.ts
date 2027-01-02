/**
 * Artwork class registry — maps the 16 defined ship classes to sprite files.
 *
 * Sprite files are right-facing transparent PNGs in /public/sprites/.
 * When a class's own sprite file is not yet available, a fallback class
 * provides a visually reasonable substitute from available artwork.
 *
 * Adding new artwork: drop the PNG into /public/sprites/ and update
 * ARTWORK_ENTRIES below. No rendering code changes required.
 */

import type { ArtworkClass } from './ships.js';

export interface ArtworkEntry {
  className: ArtworkClass;
  /** Path relative to the public root, e.g. '/sprites/disney-dream.png'. */
  spritePath: string;
  /** Reference length of the ship this sprite depicts, used in scaling. */
  referenceLength_m: number;
  /** Fallback class to use if this sprite file fails to load. */
  fallback: ArtworkClass | null;
}

export const ARTWORK_ENTRIES: ArtworkEntry[] = [
  // Disney
  {
    className:        'disney-dream',
    spritePath:       '/sprites/disney-cruise-ship.png',
    referenceLength_m: 340,
    fallback:          null,
  },
  {
    className:        'disney-wish',
    spritePath:       '/sprites/disney-wish.png',
    referenceLength_m: 341,
    fallback:          'disney-dream',
  },

  // Celebrity
  {
    className:        'celebrity-edge',
    spritePath:       '/sprites/celebrity-cruise-ship.png',
    referenceLength_m: 306,
    fallback:          null,
  },
  {
    className:        'celebrity-solstice',
    spritePath:       '/sprites/celebrity-solstice.png',
    referenceLength_m: 315,
    fallback:          'celebrity-edge',
  },

  // Royal Caribbean
  {
    className:        'royal-caribbean-icon',
    spritePath:       '/sprites/royal-caribbean-icon.png',
    referenceLength_m: 365,
    fallback:          'royal-caribbean-oasis',
  },
  {
    className:        'royal-caribbean-oasis',
    spritePath:       '/sprites/royal-caribbean-cruise-ship.png',
    referenceLength_m: 362,
    fallback:          null,
  },
  {
    className:        'royal-caribbean-voyager',
    spritePath:       '/sprites/royal-caribbean-voyager.png',
    referenceLength_m: 311,
    fallback:          'royal-caribbean-oasis',
  },
  {
    className:        'royal-caribbean-radiance',
    spritePath:       '/sprites/royal-caribbean-radiance.png',
    referenceLength_m: 293,
    fallback:          'celebrity-edge',
  },

  // Princess
  {
    className:        'princess-sphere',
    spritePath:       '/sprites/princess-sphere.png',
    referenceLength_m: 323,
    fallback:          'royal-caribbean-oasis',
  },
  {
    className:        'princess-royal',
    spritePath:       '/sprites/princess-royal.png',
    referenceLength_m: 330,
    fallback:          'celebrity-edge',
  },
  {
    className:        'princess-grand',
    spritePath:       '/sprites/princess-grand.png',
    referenceLength_m: 290,
    fallback:          'celebrity-edge',
  },
  {
    className:        'princess-coral',
    spritePath:       '/sprites/princess-coral.png',
    referenceLength_m: 294,
    fallback:          'celebrity-edge',
  },

  // Holland America
  {
    className:        'holland-america-pinnacle',
    spritePath:       '/sprites/holland-america-pinnacle.png',
    referenceLength_m: 297,
    fallback:          'celebrity-solstice',
  },
  {
    className:        'holland-america-signature',
    spritePath:       '/sprites/holland-america-signature.png',
    referenceLength_m: 297,
    fallback:          'holland-america-pinnacle',
  },
  {
    className:        'holland-america-vista',
    spritePath:       '/sprites/holland-america-vista.png',
    referenceLength_m: 285,
    fallback:          'celebrity-solstice',
  },
  {
    className:        'holland-america-r',
    spritePath:       '/sprites/holland-america-r.png',
    referenceLength_m: 237,
    fallback:          'celebrity-edge',
  },

  // Generic neutral fallback
  {
    className:        'generic',
    spritePath:       '/sprites/disney-cruise-ship.png',
    referenceLength_m: 300,
    fallback:          null,
  },
];

export const ARTWORK_BY_CLASS = new Map<ArtworkClass, ArtworkEntry>(
  ARTWORK_ENTRIES.map(e => [e.className, e]),
);
