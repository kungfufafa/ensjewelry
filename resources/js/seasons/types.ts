import type { ComponentType } from 'react';

/**
 * One seasonal look for the home page, previewed with `/?tema=<key>`. A season lives in two files:
 * resources/js/seasons/<key>.tsx (default-exports this object and imports its stylesheet) and
 * resources/css/seasons/<key>.css (its palette, illustration and ornaments, scoped under [data-season='<key>']).
 * The key must also be a variant of `Season` in src/http/handlers/home.rs, which accepts only known keys.
 *
 * Where each part appears:
 *   bar        the thin strip above the header
 *   eyebrow    above the hero's H1, with the countdown to `event.date` beside it
 *   lead       the hero's sentence under the H1 (the H1 itself never changes)
 *   Scene      the hero's illustration layer, behind the words
 *   campaign   a band between the hero and "Jelajahi koleksi"
 *   Ornament   the band's emblem, a small mark above each section heading, and the footer greeting's mark
 *   footer     one line in the footer, above the wordmark
 *   FooterArt  a thin, still strip along the footer's top edge (usually the hero's top-edge motif)
 *
 * Decorative components are rendered inside aria-hidden, pointer-events-free boxes. Their motion uses the
 * shared classes in resources/css/seasons/season.css (s-twinkle, s-sway, s-drift, s-glint), which stand
 * still under prefers-reduced-motion.
 */
export interface Season {
    /** The season's name in words, used in analytics labels (e.g. "Natal"). */
    name: string;
    /** The thin bar above the header: one short line, then a WhatsApp link with a prefilled message. */
    bar: {
        text: string;
        link: string;
        message: string;
    };
    /** A small label above the hero's H1 (e.g. "Edisi Natal 2026"). */
    eyebrow: string;
    /** Replaces the hero's lead sentence. */
    lead: string;
    /** Replaces the hero photograph; its crop (object-position) belongs in the season's stylesheet. */
    photo?: SeasonPhoto;
    /** The day being celebrated. Without a confirmed `date` no countdown shows. */
    event: SeasonEvent;
    /**
     * The hero's illustration (lights, lanterns, flowers...), drawn in inline SVG/CSS. It fills the hero
     * (position: absolute; inset: 0) and should keep to the top edge and the right side, where the words
     * are not: on a wide screen the words sit bottom left; on a phone they fill the lower two thirds.
     */
    Scene?: ComponentType;
    /** A small single-colour emblem (draw it in currentColor, square viewBox), e.g. a star or a lantern. */
    Ornament?: ComponentType;
    /** The band below the hero. */
    campaign: SeasonCampaign;
    /** One short greeting in the footer, e.g. "Selamat Natal dari keluarga En's Collections". */
    footer: string;
    /**
     * A thin strip along the top of the footer, about 40px tall, filling its width (a run of lights, a
     * frieze...). It never moves: the footer stills any s-* animation inside it.
     */
    FooterArt?: ComponentType;
}

export interface SeasonEvent {
    /** The day's name as it reads in "Natal tinggal 22 hari". */
    name: string;
    /** The day in Asia/Jakarta, `YYYY-MM-DD`. Leave it out until the date is officially confirmed. */
    date?: string;
    /** Shown instead of the countdown on the day itself, e.g. "Selamat Natal". */
    greeting: string;
}

export interface SeasonCampaign {
    /** A small label above the headline (e.g. "Edisi Natal 2026"). */
    label: string;
    headline: string;
    /** One sentence. Never a promotion, price or gift that the owner has not confirmed. */
    text: string;
    /** The WhatsApp button's words. */
    cta: string;
    /** The WhatsApp message the button prefills. */
    message: string;
    /** An optional decorative layer across the band (fills it; keep it to the edges). */
    Art?: ComponentType;
}

export interface SeasonPhoto {
    src: string;
    /** Smaller crops of the same photo, for a phone (see responsivePhoto in lib/site.ts). */
    srcSet?: string;
    sizes?: string;
    width: number;
    height: number;
    alt: string;
}
