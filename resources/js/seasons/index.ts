import '../../css/seasons/season.css';

import type { Season } from './types';

export type { Season } from './types';

/**
 * Every resources/js/seasons/<key>.tsx is a look and is picked up here, so adding one never edits this file.
 * Eager, so the server render already carries the look's markup and styles (no flash on first paint).
 * Shared code stays in .ts files or a subfolder, so the glob never mistakes it for a look.
 */
const modules = import.meta.glob<Season>('./*.tsx', { eager: true, import: 'default' });

const looks = new Map(Object.entries(modules).map(([path, look]) => [path.slice(2, -'.tsx'.length), look]));

export function findSeason(key: string | null | undefined): { key: string; season: Season } | undefined {
    const season = key ? looks.get(key) : undefined;

    return key && season ? { key, season } : undefined;
}
