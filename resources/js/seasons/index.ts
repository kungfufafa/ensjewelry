import '../../css/seasons/season.css';

import { createContext, useContext } from 'react';

import type { Season } from './types';

export type { Season, SeasonCampaign, SeasonEvent, SeasonPhoto } from './types';
export { countdown } from './countdown';
export type { Countdown } from './countdown';

/**
 * Every resources/js/seasons/<key>.tsx is picked up here, so adding a season never edits this file.
 * Eager, so the server render already carries the season's markup and styles (no flash on first paint).
 * Shared code stays in .ts files (or a subfolder) so the glob never mistakes it for a season.
 */
const modules = import.meta.glob<Season>('./*.tsx', { eager: true, import: 'default' });

const seasons = new Map(Object.entries(modules).map(([path, season]) => [path.slice(2, -'.tsx'.length), season]));

export function findSeason(key: string | null | undefined): { key: string; season: Season } | undefined {
    const season = key ? seasons.get(key) : undefined;

    return key && season ? { key, season } : undefined;
}

/** The season being previewed, for parts of the page far from where it is chosen (section headings, footer). */
export const SeasonContext = createContext<Season | undefined>(undefined);

export function useSeason() {
    return useContext(SeasonContext);
}
