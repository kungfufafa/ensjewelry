// Display formatting for the analytics dashboard (id-ID). Rates arrive as 0..1 ratios, durations as ms.

import type { Granularity } from '@/types/analytics';

/** Reporting timezone used by the backend for local dates (ANALYTICS_TIMEZONE default). */
export const REPORT_TIMEZONE = 'Asia/Jakarta';

const integer = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('id-ID', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});
const signedPercent = new Intl.NumberFormat('id-ID', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
});

export function formatNumber(value: number): string {
    return integer.format(value);
}

export function formatDecimal(value: number): string {
    return decimal.format(value);
}

/** Axis ticks: in full below 10.000, compact above. */
export function formatAxis(value: number): string {
    return Math.abs(value) >= 10_000 ? compact.format(value) : integer.format(value);
}

export function formatPercent(ratio: number): string {
    return percent.format(Number.isFinite(ratio) ? ratio : 0);
}

export function formatDelta(ratio: number): string {
    return signedPercent.format(ratio);
}

/** "2 mnt 05 dtk", "45 dtk", "1 j 05 mnt". */
export function formatDuration(ms: number): string {
    const total = Math.max(0, Math.round(ms / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    if (hours > 0) return `${hours} j ${pad(minutes)} mnt`;
    if (minutes > 0) return `${minutes} mnt ${pad(seconds)} dtk`;
    return `${seconds} dtk`;
}

/** A `YYYY-MM-DD` (optionally `THH:mm`) local reporting value as a UTC-anchored Date, so formatting never shifts it. */
export function parseLocal(value: string): Date {
    const [date, time = '00:00'] = value.split('T');
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0));
}

const dateFormat = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
});
const shortDateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const weekdayFormat = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});

/** "2 Des 2026" for a local `YYYY-MM-DD`. */
export function formatDate(value: string): string {
    return dateFormat.format(parseLocal(value));
}

/** "Rabu, 2 Desember 2026" for a local `YYYY-MM-DD`. */
export function formatLongDate(value: string): string {
    return weekdayFormat.format(parseLocal(value));
}

export function formatRange(from: string, to: string): string {
    return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

/** Axis label for a trend bucket at the given granularity. */
export function formatBucket(value: string, granularity: Granularity): string {
    const date = parseLocal(value);
    switch (granularity) {
        case 'hour':
            return `${String(date.getUTCHours()).padStart(2, '0')}.00`;
        case 'week':
            return `Mg ${shortDateFormat.format(date)}`;
        case 'month':
            return monthFormat.format(date);
        default:
            return shortDateFormat.format(date);
    }
}

/** Tooltip label for a trend bucket. */
export function formatBucketLong(value: string, granularity: Granularity): string {
    const date = parseLocal(value);
    switch (granularity) {
        case 'hour':
            return `${dateFormat.format(date)}, ${String(date.getUTCHours()).padStart(2, '0')}.00`;
        case 'week':
            return `Minggu mulai ${dateFormat.format(date)}`;
        case 'month':
            return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
        default:
            return dateFormat.format(date);
    }
}

const timestampFormat = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: REPORT_TIMEZONE,
});
const timeFormat = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: REPORT_TIMEZONE,
});
const timeSecondsFormat = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: REPORT_TIMEZONE,
});

/** "2 Des 2026 14.05" for an RFC 3339 UTC timestamp, shown in the reporting timezone. */
export function formatTimestamp(value: string): string {
    return timestampFormat.format(new Date(value));
}

export function formatTime(value: string, seconds = false): string {
    return (seconds ? timeSecondsFormat : timeFormat).format(new Date(value));
}

const relative = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' });

/** "2 menit yang lalu". */
export function formatRelative(value: string, now: number = Date.now()): string {
    const seconds = Math.round((new Date(value).getTime() - now) / 1000);
    const abs = Math.abs(seconds);
    if (abs < 45) return 'baru saja';
    if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute');
    if (abs < 86_400) return relative.format(Math.round(seconds / 3600), 'hour');
    if (abs < 2_592_000) return relative.format(Math.round(seconds / 86_400), 'day');
    if (abs < 31_536_000) return relative.format(Math.round(seconds / 2_592_000), 'month');
    return relative.format(Math.round(seconds / 31_536_000), 'year');
}

let regionNames: Intl.DisplayNames | null = null;

/** Indonesian country name for an ISO alpha-2 code; empty means unknown. */
export function countryName(code: string): string {
    if (!code) return 'Tidak diketahui';
    try {
        regionNames ??= new Intl.DisplayNames(['id'], { type: 'region' });
        return regionNames.of(code.toUpperCase()) ?? code;
    } catch {
        return code;
    }
}

let languageNames: Intl.DisplayNames | null = null;

export function languageName(code: string): string {
    if (!code) return 'Tidak diketahui';
    try {
        languageNames ??= new Intl.DisplayNames(['id'], { type: 'language' });
        return languageNames.of(code) ?? code;
    } catch {
        return code;
    }
}

/**
 * A short visitor id, always 8 characters so anonymous and known ids line up. The `a_` prefix of anonymous ids
 * is dropped; callers mark anonymity separately (a muted "anonim", a description line) and keep the full id in titles.
 */
export function shortId(id: string): string {
    return (id.startsWith('a_') ? id.slice(2) : id).slice(0, 8);
}

/**
 * A region that came from IP location, or `''`. Older sessions stored the browser's time zone as the region
 * ("Indonesia Barat (WIB)"); that names a zone, not a place, so it reads as unknown everywhere.
 */
export function ipRegion(region: string | null | undefined): string {
    return region && !/\((WIB|WITA|WIT)\)$/.test(region) ? region : '';
}

/** `''` from the backend means unknown/none. */
export function orDash(value: string | null | undefined, fallback = '—'): string {
    return value ? value : fallback;
}

const GOAL_LABELS: Record<string, string> = {
    whatsapp: 'Chat WhatsApp',
    directions: 'Petunjuk arah store',
    phone: 'Telepon store',
    instagram: 'Kunjungi Instagram',
};

export function goalLabel(key: string): string {
    return GOAL_LABELS[key] ?? key;
}

const EVENT_LABELS: Record<string, string> = {
    pageview: 'Membuka halaman',
    section_view: 'Melihat bagian',
    whatsapp_click: 'Klik WhatsApp',
    map_click: 'Klik peta',
    instagram_click: 'Klik Instagram',
    threads_click: 'Klik Threads',
    phone_click: 'Klik telepon',
    outbound_click: 'Klik tautan keluar',
    nav_click: 'Klik navigasi',
    cta_click: 'Klik tombol',
    size_start: 'Mulai ukur cincin',
    size_scale: 'Kalibrasi kartu',
    size_check: 'Cek ukuran cincin',
    click: 'Klik lainnya',
};

export function eventLabel(name: string): string {
    return EVENT_LABELS[name] ?? name.replaceAll('_', ' ');
}

const CHANNEL_LABELS: Record<string, string> = {
    paid: 'Iklan berbayar',
    organic_search: 'Pencarian organik',
    social: 'Media sosial',
    referral: 'Referral',
    email: 'Email',
    campaign: 'Kampanye lain',
    direct: 'Langsung',
};

export function channelLabel(key: string): string {
    return CHANNEL_LABELS[key] ?? (key || 'Tidak diketahui');
}

const DEVICE_LABELS: Record<string, string> = { desktop: 'Desktop', mobile: 'Seluler', tablet: 'Tablet' };

export function deviceLabel(key: string): string {
    return DEVICE_LABELS[key] ?? (key || 'Tidak diketahui');
}

const SOURCE_SENTINELS: Record<string, string> = {
    '(direct)': 'langsung',
    '(none)': 'tanpa medium',
    '(not set)': 'tidak diketahui',
};

/** Display label for a raw source/medium/campaign value: sentinels and empty values in Indonesian, stored values untouched. */
export function sourceLabel(value: string): string {
    const raw = value.trim();
    if (!raw) return 'tidak diketahui';
    return SOURCE_SENTINELS[raw.toLowerCase()] ?? raw;
}
