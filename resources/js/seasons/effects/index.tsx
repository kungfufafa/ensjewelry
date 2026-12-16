import type { CSSProperties } from 'react';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** A four-point sparkle, the shape of light catching a cut stone. */
export const sparkle = 'M0-10C.9-3.2 3.2-.9 10 0 3.2.9.9 3.2 0 10-.9 3.2-3.2.9-10 0-3.2-.9-.9-3.2 0-10Z';

/** Where a light sits, in % of the hero, and how wide it is in px. `wide` ones are left off a phone. */
export interface Spot {
    left: number;
    top: number;
    size: number;
    wide?: boolean;
}

/**
 * Places for small lights, clear of her face (a little right of centre) and of the words (bottom left): the
 * upper right first, then along the top.
 */
export const scatter: Spot[] = [
    { left: 88, top: 16, size: 13 },
    { left: 71, top: 9, size: 9, wide: true },
    { left: 95, top: 44, size: 10, wide: true },
    { left: 83, top: 6, size: 10 },
    { left: 79, top: 34, size: 8, wide: true },
    { left: 93, top: 28, size: 8 },
    { left: 13, top: 9, size: 9 },
    { left: 98, top: 12, size: 7, wide: true },
    { left: 86, top: 56, size: 8, wide: true },
    { left: 27, top: 6, size: 7 },
    { left: 74, top: 48, size: 6, wide: true },
    { left: 5, top: 22, size: 7, wide: true },
    { left: 41, top: 12, size: 6, wide: true },
];

const seconds = (value: number) => `${value.toFixed(1)}s`;

function place(spot: Spot): CSSProperties {
    return { left: `${spot.left}%`, top: `${spot.top}%`, width: spot.size };
}

/** Small sparkles that dim and brighten, each on its own beat. */
export function Sparkles({ spots }: { spots: Spot[] }) {
    return spots.map((spot, index) => (
        <span
            className="fx-spark s-twinkle"
            data-wide={spot.wide || undefined}
            key={index}
            style={
                {
                    ...place(spot),
                    '--s-dur': seconds(3 + (index % 4) * 0.7),
                    '--s-delay': seconds(-((index * 1.3) % 4)),
                    '--s-low': '0.12',
                } as Vars
            }
        >
            <svg viewBox="-10 -10 20 20">
                <path d={sparkle} fill="currentColor" />
            </svg>
        </span>
    ));
}

/** A glint: one larger sparkle with the fine cross of light a camera sees on a diamond. Use one or two. */
export function Glints({ spots }: { spots: Spot[] }) {
    return spots.map((spot, index) => (
        <span
            className="fx-glint s-glint"
            data-wide={spot.wide || undefined}
            key={index}
            style={
                {
                    ...place(spot),
                    '--s-dur': seconds(5.5 + index * 1.4),
                    '--s-delay': seconds(-index * 2.2),
                    '--s-low': '0.45',
                } as Vars
            }
        >
            <svg viewBox="-24 -24 48 48" fill="none">
                <path
                    d="M-23 0H23M0-23V23"
                    stroke="currentColor"
                    strokeWidth="0.5"
                    strokeLinecap="round"
                    opacity="0.7"
                />
                <path d={sparkle} fill="currentColor" />
            </svg>
        </span>
    ));
}

/** Large, soft, out-of-focus lights that breathe slowly, like a showroom's lamps seen past a stone. */
export function Bokeh({ spots }: { spots: Spot[] }) {
    return spots.map((spot, index) => (
        <span
            className="fx-bokeh s-twinkle"
            data-wide={spot.wide || undefined}
            key={index}
            style={
                {
                    ...place(spot),
                    '--s-dur': seconds(7 + (index % 3) * 1.5),
                    '--s-delay': seconds(-index * 2.4),
                    '--s-low': '0.4',
                } as Vars
            }
        />
    ));
}

/**
 * Fine specks on a slow loop: falling like snow, or `rising` like gold dust. They are spread by the golden
 * ratio, so no two share a column or a beat, and the same on the server as in the browser.
 */
export function Specks({ count, rising = false }: { count: number; rising?: boolean }) {
    return Array.from({ length: count }, (_, index) => {
        const duration = 13 + (index % 5) * 2.4;

        return (
            <span
                className="fx-speck s-drift"
                data-rising={rising || undefined}
                key={index}
                style={
                    {
                        left: `${((index * 61.8 + 9) % 100).toFixed(1)}%`,
                        top: `${(((index * 38.2) % 62) + (rising ? 34 : -6)).toFixed(1)}%`,
                        width: 2 + (index % 4),
                        '--s-dur': seconds(duration),
                        '--s-delay': seconds(-((index * 2.7) % duration)),
                        '--s-sideways': `${index % 2 ? -18 : 22}px`,
                    } as Vars
                }
            />
        );
    });
}
