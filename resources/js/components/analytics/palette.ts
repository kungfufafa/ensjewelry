// Chart colors (dataviz reference palette, validated with validate_palette.js in light mode on #ffffff).
// Categorical slots are assigned by entity in a fixed order, never by rank, so a filter never repaints survivors.

export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

export const ACCENT = '#ff6600';
export const COMPARISON = '#8f8f8f';
export const GRID = '#e7e7e7';
export const AXIS = '#c2c2c2';
export const TEXT_SECONDARY = '#666666';
export const OTHER = '#b5b5b5';

/** Sequential blue ramp (100 → 700) for magnitude, e.g. the heatmap. */
export const SEQUENTIAL = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
export const EMPTY_CELL = '#f2f2f2';

const CHANNEL_ORDER = ['paid', 'organic_search', 'social', 'referral', 'email', 'campaign', 'direct'];
const DEVICE_ORDER = ['desktop', 'mobile', 'tablet'];
const GOAL_ORDER = ['whatsapp', 'directions', 'instagram'];

function slot(order: string[], key: string): string {
    const index = order.indexOf(key);
    return index === -1 ? OTHER : SERIES[index % SERIES.length];
}

export const channelColor = (key: string) => slot(CHANNEL_ORDER, key);
export const deviceColor = (key: string) => slot(DEVICE_ORDER, key);
export const goalColor = (key: string) => slot(GOAL_ORDER, key);
export const loyaltyColor = (key: 'new' | 'returning') => (key === 'new' ? SERIES[0] : SERIES[1]);

export function channelRank(key: string): number {
    const index = CHANNEL_ORDER.indexOf(key);
    return index === -1 ? CHANNEL_ORDER.length : index;
}
