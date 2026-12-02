import { router, usePage } from '@inertiajs/react';
import { useCallback, useEffect } from 'react';

import { countryName } from '@/lib/analytics-format';
import type { FilterOptions, ReportFilters, Segment } from '@/types/analytics';

/** Data props each report page reloads when its filters change (partial reload keeps the layout and scroll). */
const RELOAD_KEYS: Record<string, string[]> = {
    'analytics/Overview': ['kpis', 'trend', 'channels', 'topPages', 'devices', 'newVsReturning'],
    'analytics/Acquisition': ['channels', 'channelTrend', 'sources', 'referrers', 'campaigns'],
    'analytics/Behavior': ['pages', 'entryPages', 'exitPages', 'interactions', 'sections', 'flows'],
    'analytics/Audience': [
        'countries',
        'regions',
        'cities',
        'devices',
        'browsers',
        'os',
        'languages',
        'heatmap',
        'newVsReturning',
    ],
    'analytics/Conversions': ['goals', 'conversionTrend', 'funnel', 'breakdowns'],
    'analytics/Visitors': ['visitors'],
};

/** Changes to apply: `null` (or '') removes a parameter. Keys are query (snake_case) names. */
export type FilterChanges = Partial<Record<string, string | number | null>>;

type SegmentKey = keyof Segment;

export interface SegmentDefinition {
    key: SegmentKey;
    param: string;
    label: string;
    options?: keyof FilterOptions;
}

export const SEGMENTS: SegmentDefinition[] = [
    { key: 'channel', param: 'channel', label: 'Kanal', options: 'channels' },
    { key: 'source', param: 'source', label: 'Sumber', options: 'sources' },
    { key: 'medium', param: 'medium', label: 'Medium', options: 'mediums' },
    { key: 'campaign', param: 'campaign', label: 'Kampanye', options: 'campaigns' },
    { key: 'device', param: 'device', label: 'Perangkat', options: 'devices' },
    { key: 'browser', param: 'browser', label: 'Browser', options: 'browsers' },
    { key: 'os', param: 'os', label: 'Sistem operasi', options: 'os' },
    { key: 'country', param: 'country', label: 'Negara', options: 'countries' },
    { key: 'landing', param: 'landing', label: 'Halaman masuk' },
    { key: 'visitorType', param: 'visitor_type', label: 'Jenis pengunjung' },
    { key: 'goal', param: 'goal', label: 'Sasaran', options: 'goals' },
];

export const VISITOR_TYPES = [
    { value: 'new', label: 'Pengunjung baru' },
    { value: 'returning', label: 'Pengunjung kembali' },
];

/** Human label for an active segment value. */
export function segmentValueLabel(definition: SegmentDefinition, value: string, options?: FilterOptions): string {
    if (definition.key === 'visitorType') return VISITOR_TYPES.find((type) => type.value === value)?.label ?? value;
    const choice = definition.options ? options?.[definition.options].find((option) => option.value === value) : null;
    if (definition.key === 'country') return countryName(value);
    return choice?.label || value || '(kosong)';
}

/** The current filters as a snake_case query, defaults omitted so URLs stay short. */
export function filterQuery(filters: ReportFilters, changes: FilterChanges = {}): Record<string, string> {
    const query: Record<string, string | number | null | undefined> = {
        period: filters.period === '28d' ? null : filters.period,
        from: filters.period === 'custom' ? filters.from : null,
        to: filters.period === 'custom' ? filters.to : null,
        compare: filters.compare === 'previous' ? null : filters.compare,
        granularity: filters.granularityMode === 'auto' ? null : filters.granularityMode,
        q: filters.q,
        sort: filters.sort === 'lastSeenAt' ? null : filters.sort,
        dir: filters.dir === 'desc' ? null : filters.dir,
        page: filters.page > 1 ? filters.page : null,
        per_page: filters.perPage === 25 ? null : filters.perPage,
        converted: filters.converted,
    };
    for (const segment of SEGMENTS) query[segment.param] = filters[segment.key];

    Object.assign(query, changes);
    if (changes.period && changes.period !== 'custom') {
        query.from = null;
        query.to = null;
    }

    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(query)) {
        if (value !== null && value !== undefined && value !== '') clean[key] = String(value);
    }
    return clean;
}

const VISITOR_LIST_KEYS = ['q', 'sort', 'dir', 'page', 'per_page', 'converted'];

/** The period and segment as a `?query` (visitors-only list keys dropped), to carry across report pages. */
export function reportQuery(filters: ReportFilters): string {
    const query = filterQuery(filters);
    for (const key of VISITOR_LIST_KEYS) delete query[key];
    const params = new URLSearchParams(query).toString();
    return params ? `?${params}` : '';
}

/*
 * Pages without filters (real-time, users, settings, visitor detail) keep the last report context
 * in memory, so going back to a report from them doesn't silently drop the period and segment.
 */
let lastReportQuery = '';
let lastVisitorsUrl = '';

/** The report `?query` for links: the current page's filters, or the last ones seen in this tab. */
export function useReportQuery(): string {
    const page = usePage<{ filters?: ReportFilters }>();
    const filters = page.props.filters;
    const query = filters ? reportQuery(filters) : lastReportQuery;

    useEffect(() => {
        if (!filters) return;
        lastReportQuery = query;
        if (page.component === 'analytics/Visitors') lastVisitorsUrl = page.url;
    }, [filters, query, page.component, page.url]);

    return query;
}

/** Where "Semua pengunjung" goes back to: the list as it was last seen (search, sort, page, filters). */
export function visitorsListUrl(): string {
    return lastVisitorsUrl || `/analytics/visitors${lastReportQuery}`;
}

export function exportUrl(filters: ReportFilters, report: string, format: 'csv' | 'xlsx'): string {
    const params = new URLSearchParams({ report, format, ...filterQuery(filters) });
    return `/analytics/export?${params.toString()}`;
}

/** Current filters plus a function that applies changes with a partial reload of the page's data props. */
export function useReportFilters() {
    const page = usePage<{ filters: ReportFilters; options?: FilterOptions }>();
    const { filters, options } = page.props;
    const component = page.component;

    const apply = useCallback(
        (changes: FilterChanges, { keepPage = false }: { keepPage?: boolean } = {}) => {
            const next = filterQuery(filters, keepPage ? changes : { page: null, ...changes });
            const path = window.location.pathname;
            router.get(path, next, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['filters', 'options', ...(RELOAD_KEYS[component] ?? [])],
            });
        },
        [filters, component],
    );

    return { filters, options, apply };
}

/** Drill-down: clicking a breakdown row narrows every report to that segment. */
export function useDrillDown(param: string | undefined) {
    const { apply } = useReportFilters();
    return useCallback(
        (value: string) => {
            if (param) apply({ [param]: value });
        },
        [apply, param],
    );
}
