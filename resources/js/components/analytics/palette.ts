// Chart colors: warm graphite with the brand orange as the one accent, like ink and a gold mark in a ledger.
// Orange means "this period" or "the primary goal" and nothing else: no category ever borrows it.
// Categorical slots are assigned by entity in a fixed order, never by rank, so a filter never repaints survivors.

export const ACCENT = '#ff6600';
export const COMPARISON = '#8f8f8f';
export const GRID = '#e7e7e7';
export const AXIS = '#c2c2c2';
export const TEXT_SECONDARY = '#666666';
export const OTHER = '#b5b5b5';

/** One bar colour for every ranked list: the label already names the row, so hue carries nothing. */
export const BAR = '#8c8079';

/**
 * Muted categorical hues (OKLCH C ≈ 0.10–0.11), in channel stack order. Validated with the dataviz
 * validator: every adjacent pair clears ΔE 20 under normal vision and ΔE 8 under protan/deutan
 * simulation. Ochre and rose sit under 3:1 on white, so every chart using them ships a data table.
 */
export const SERIES = ['#8572bb', '#c6a853', '#0b8f86', '#7d3a62', '#dd889c', '#699c5e', '#305f98'];

/** Graphite steps for two- and three-part splits, where hue would only add noise: dark, mid, light. */
export const NEUTRAL_DARK = '#4a3f38';
export const NEUTRAL_MID = '#8c8079';
export const NEUTRAL_LIGHT = '#d6ccc2';

/** Sequential orange ramp (light → deep) for magnitude, e.g. the heatmap. Starts clear of EMPTY_CELL. */
export const SEQUENTIAL = ['#ffcfa8', '#ffaa70', '#ff8533', '#e65c00', '#a84300'];
export const EMPTY_CELL = '#f2f2f2';

const CHANNEL_ORDER = ['paid', 'organic_search', 'social', 'referral', 'email', 'campaign', 'direct'];

const CHANNEL_COLORS: Record<string, string> = Object.fromEntries(
    CHANNEL_ORDER.map((key, index) => [key, SERIES[index]]),
);

const DEVICE_COLORS: Record<string, string> = {
    desktop: NEUTRAL_DARK,
    mobile: NEUTRAL_MID,
    tablet: NEUTRAL_LIGHT,
};

/** The primary goal carries the accent; the others take hues that stay apart from orange and from each other. */
const GOAL_COLORS: Record<string, string> = {
    whatsapp: ACCENT,
    directions: '#305f98',
    phone: '#0b8f86',
    instagram: '#7d3a62',
};

export const channelColor = (key: string) => CHANNEL_COLORS[key] ?? OTHER;
export const deviceColor = (key: string) => DEVICE_COLORS[key] ?? OTHER;
export const goalColor = (key: string) => GOAL_COLORS[key] ?? OTHER;
/** Returning visitors are the dark step; new visitors a lighter graphite that still reads as a line on white. */
export const loyaltyColor = (key: 'new' | 'returning') => (key === 'new' ? '#a09286' : NEUTRAL_DARK);

export function channelRank(key: string): number {
    const index = CHANNEL_ORDER.indexOf(key);
    return index === -1 ? CHANNEL_ORDER.length : index;
}
