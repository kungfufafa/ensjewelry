import type { ComponentType } from 'react';

/**
 * One look for the home page: a palette and a single quiet effect over the hero. Nothing else changes; the
 * words, the photograph and every section are the ones the site has on any other day.
 *
 * A look lives in two files: resources/js/seasons/<key>.tsx (default-exports this object and imports its
 * stylesheet) and resources/css/seasons/<key>.css (its palette, the hero's tint and the effect's colours,
 * scoped under [data-season='<key>']). The key must also be a variant of `SeasonLook` in src/models/season.rs.
 * Themes in the dashboard (Tema musiman) pick a look and the days it runs.
 */
export interface Season {
    /**
     * The hero's effect: light, not pictures (sparkles, snow, gold dust). It fills the hero behind the words,
     * inside an aria-hidden, pointer-events-free box. Build it from resources/js/seasons/effects and keep it
     * sparse; its motion stands still under prefers-reduced-motion.
     */
    Scene?: ComponentType;
    /** A small single-colour emblem (draw it in currentColor, square viewBox) that marks the look in the dashboard. */
    Ornament?: ComponentType;
}
