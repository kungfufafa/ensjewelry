import type { SeasonEvent } from './types';

export type Countdown =
    | { kind: 'days'; days: number; text: string }
    | { kind: 'today'; text: string }
    | { kind: 'date'; text: string };

/** Fixed names rather than `Intl`, so the server render and every browser print the same words. */
const weekdays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

/**
 * Where the event stands from `today`, both `YYYY-MM-DD` dates in Asia/Jakarta. `today` comes from the server
 * (src/http/handlers/home.rs), so the server render and the browser agree. Up to 60 days ahead it counts
 * the days ("Natal tinggal 22 hari"); further ahead it names the date ("Sabtu, 6 Februari 2027"); on the
 * day it greets. Nothing shows without a confirmed date or once the day has passed.
 */
export function countdown(event: SeasonEvent, today: string | undefined): Countdown | undefined {
    if (!event.date || !today) return undefined;

    const target = dayNumber(event.date);
    const days = Math.round((target - dayNumber(today)) / 86_400_000);

    if (Number.isNaN(days) || days < 0) return undefined;
    if (days === 0) return { kind: 'today', text: event.greeting };
    if (days > 60) return { kind: 'date', text: longDate(target) };

    return { kind: 'days', days, text: `${event.name} tinggal ${days} hari` };
}

function dayNumber(date: string) {
    const [year, month, day] = date.split('-').map(Number);

    return Date.UTC(year, month - 1, day);
}

/** "Sabtu, 6 Februari 2027", read in UTC because `dayNumber` placed the day at UTC midnight. */
function longDate(time: number) {
    const date = new Date(time);

    return `${weekdays[date.getUTCDay()]}, ${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
