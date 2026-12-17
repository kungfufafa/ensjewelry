/** One size of the chart as src/http/handlers/ring_sizes.rs sends it: the inside of a ring, in millimetres. */
export interface RingSize {
    number: number;
    circumference: number;
    diameter: number;
}

/** A measurement set against the chart. */
export interface SizeMatch {
    size: RingSize;
    /** The next size up, when the measurement is noticeably over `size` and a wide ring might feel tight. */
    roomier?: RingSize;
}

/**
 * The size whose circumference is nearest. Halfway between two goes to the larger one, which is the easier to
 * resize; a measurement more than half a step outside the chart matches nothing.
 */
export function matchSize(sizes: RingSize[], circumference: number): SizeMatch | undefined {
    const index = nearestIndex(sizes, circumference);
    const size = sizes[index];
    if (!size) return undefined;

    const over = circumference - size.circumference;
    const larger = sizes[index + 1];
    const smaller = sizes[index - 1];
    // Past either end of the chart the step is the one on its inner side.
    const neighbour = (over > 0 ? larger : smaller) ?? larger ?? smaller;
    const step = neighbour ? Math.abs(neighbour.circumference - size.circumference) : 0;
    if (Math.abs(over) > step / 2) return undefined;

    return { size, roomier: over > step / 4 ? larger : undefined };
}

function nearestIndex(sizes: RingSize[], circumference: number) {
    let nearest = 0;
    sizes.forEach((size, index) => {
        const current = sizes[nearest];
        if (
            current &&
            Math.abs(size.circumference - circumference) <= Math.abs(current.circumference - circumference)
        ) {
            nearest = index;
        }
    });

    return nearest;
}

export function circumferenceOf(diameter: number) {
    return Math.round(diameter * Math.PI * 10) / 10;
}

export function diameterOf(circumference: number) {
    return circumference / Math.PI;
}

/** "52", "52,5", "52.5" or "52 mm" as a positive decimal number; rejects hex, scientific notation, and text. */
export function parseMillimetres(text: string): number | undefined {
    const trimmed = text
        .trim()
        .replace(/\s*mm$/i, '')
        .trim();
    if (!/^\d+(?:[.,]\d+)?$/.test(trimmed)) return undefined;
    const value = Number(trimmed.replace(',', '.'));

    return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** A measurement the Indonesian way, to one decimal and without a trailing zero: 52 and 16,6. */
export function millimetres(value: number) {
    const text = value.toFixed(1);

    return text.endsWith('.0') ? text.slice(0, -2) : text.replace('.', ',');
}
